# Runbook

Operating notes for what is in production. Each slice adds to this file.

## What runs

| Workflow | When | What it does |
|---|---|---|
| `.github/workflows/article-aggregator-digest.yml` | Daily 05:53 UTC (≈ 08:53 EAT, may start up to ~30 min late) and manual | Fetches feeds, keeps last-24 h keyword matches, posts a header message plus up to 10 article messages (arXiv and TechCrunch capped at 2, LangChain at 3) |
| `.github/workflows/article-aggregator-poll.yml` | Every 2 h at :23 UTC and manual | Applies pending migrations, then fetches feeds and stores each new keyword match once in Postgres (dedup). Posts nothing. |
| `.github/workflows/article-aggregator.yml` | PRs and pushes to `main` touching the project | pytest (with a Postgres service for integration tests), ruff, mypy |

Until slice 2b the digest does not read the database: what poll stores is dedup history and real usage data only.

Slice 1 has no database: a second run on the same day posts the same articles again, and a run that fails partway (`posted K of N digest messages, then failed`) leaves its first K messages in the channel; a rerun posts all N again. Delete the partial set by hand first if that matters. Use manual runs on the **test** channel.

## One-time setup

1. **Discord bot.** In the Discord Developer Portal, create an application, add a bot, and copy its token. Invite it with the `bot` scope and these permissions on the digest and test channels: View Channel, Send Messages, Embed Links, Read Message History. The bot needs no privileged intents.
2. **Channel IDs.** Turn on Developer Mode in Discord, then right-click each channel → Copy Channel ID.
3. **GitHub environment.** In repo Settings → Environments, create `article-aggregator` and add:
   - secret `DISCORD_DIGEST_BOT_TOKEN`;
   - variables `DISCORD_DIGEST_CHANNEL_ID` (readers) and `DISCORD_DIGEST_TEST_CHANNEL_ID` (private test channel);
   - secret `DATABASE_URL` (step 4).
4. **Database (Neon free tier).** Create a project and copy the connection string for the **direct** endpoint: the host must not contain `-pooler`. Poll and digest share a session advisory lock, which a transaction-mode pooler can silently break. Keep `?sslmode=require`. Store it as the `DATABASE_URL` secret.
5. **First poll is a seed.** Feeds carry years of old posts (a live test on 2026-11-20 found 569 matches on the first poll, OpenAI's back to 2017). Before the first scheduled poll, run Actions → **Article aggregator poll** → Run workflow with **seed** ticked, so all of them are stored as `skipped` dedup history and never posted. If a scheduled poll ran first, see *Restore after database loss* below.

`workflow_dispatch` only appears in the Actions tab once the workflow file is on `main`.

## Manual run to the test channel

Actions → **Article aggregator digest** → Run workflow → `target: test`.

Locally:

```bash
cd projects/internal-tools/article-aggregator
python -m pip install -e '.[dev]'
article-aggregator digest --dry-run          # prints the payload; needs no secrets
cp .env.example .env                         # fill in values; .env is gitignored
set -a; . ./.env; set +a
article-aggregator digest --target test
```

Exit codes: `0` ok (including a quiet day with no post), `1` all feeds failed or Discord rejected the post, `2` bad config or missing environment variable.

`poll` and `migrate` use the same codes: `1` also covers a database or migration error. `poll` exits `0` without doing anything when another poll or digest holds the run lock.

## Run migrations

Migrations are the numbered files in `migrations/`. Every poll run applies pending ones first, so a merged migration reaches production at the next poll. To apply one by hand:

```bash
set -a; . ./.env; set +a          # needs DATABASE_URL
article-aggregator migrate        # idempotent: "database is up to date" when nothing is pending
```

`migrate` applies all pending files in one transaction and records each in `schema_migrations` with a checksum. It refuses to run, changing nothing, if an applied file was edited or is missing from `migrations/`: never edit an applied migration, add a new numbered file instead.

## Restore after database loss

The database holds only rebuildable state; feeds and keywords live in `config/`.

1. Create a new database (One-time setup, step 4) and update the `DATABASE_URL` secret.
2. Actions → **Article aggregator poll** → Run workflow with **seed** ticked. It applies the migrations, then stores every current match as `skipped`, so nothing already posted is posted again.

Locally: `article-aggregator migrate`, then `article-aggregator poll --seed`.

Articles that appeared between the last good poll and the seed are stored as `skipped` too, and are never posted.

## Pause polling

Actions → **Article aggregator poll** → `⋯` → **Disable workflow**. Re-enabling it is safe: dedup catches everything already stored.

## Rotate the bot token

1. Developer Portal → the application → Bot → **Reset Token**. The old token stops working immediately.
2. Update the `DISCORD_DIGEST_BOT_TOKEN` secret in the `article-aggregator` environment.
3. Run the workflow manually with `target: test` to confirm.
4. If the token may have leaked, also check the server audit log for actions by the bot.

## Disable or re-enable the daily digest

Actions → **Article aggregator digest** → `⋯` → **Disable workflow** (or **Enable workflow**). This stops scheduled and manual runs; nothing else needs changing. GitHub also disables scheduled workflows automatically after 60 days without repository activity in public repos.

## Change feeds or keywords

Edit `config/feeds.yaml` or `config/keywords.yaml` in a PR. CI loads the repository config, so a schema mistake fails the PR, not the morning run.

## When a run fails

Open the failed run's log. The last `INFO article_aggregator.digest` line has the counts (feeds ok/failed, entries, matched).
- `feed '…' failed`: that feed was skipped; the digest still posted. Persistent failures: fix or disable the feed.
- `all N enabled feeds failed`: usually a runner network problem; re-run the job.
- Poll: the last `INFO article_aggregator.poll` line has the counts (feeds ok/failed, entries, matched, new, duplicates). `connection ... failed` or a timeout: check Neon's status and the `DATABASE_URL` secret. Neon suspends idle databases; the first connection after that can take a few seconds but stays inside the 10 s connect timeout.
- `migration … was edited after it was applied`: someone changed an applied file. Revert that file and put the change in a new migration.
- `Discord API returned HTTP 401`: bad token (rotate it). `403` (`Missing Access`, code 50001): the token is valid but the bot cannot see that channel. Nothing was posted if the log says `posted 0 of N`. Check in order: (1) the bot is in the server (look for it in the member list); (2) the channel's own permissions give the bot or its role View Channel, Send Messages, Embed Links and Read Message History, because private channels do not inherit server-level roles; (3) the channel ID variable was copied from a channel in the server the bot is in (not a category or server ID), and the run used the variable you meant (`workflow_dispatch` defaults to `test`). `404`: wrong channel ID.
