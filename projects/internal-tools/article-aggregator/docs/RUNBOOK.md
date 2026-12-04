# Runbook

Operating notes for what is in production. Each slice adds to this file.

## What runs

| Workflow | When | What it does |
|---|---|---|
| `.github/workflows/article-aggregator-digest.yml` | Daily 05:53 UTC (≈ 08:53 EAT; GitHub can start it hours late) and manual | Takes the run lock, runs one final poll, snapshots the pending articles, posts a header message plus up to 10 article messages (arXiv and TechCrunch capped at 2, LangChain at 3), retires the rest of the snapshot as `skipped`, then prunes old dedup state |
| `.github/workflows/article-aggregator-poll.yml` | Every 2 h at :23 UTC and manual | Applies pending migrations, then fetches feeds and stores each new keyword match once in Postgres (dedup), with a plain-text summary (`summary_status` `rss_summary`, or `none` when the feed gave no usable text). Posts nothing. |
| `.github/workflows/article-aggregator.yml` | PRs and pushes to `main` touching the project | pytest (with a Postgres service for integration tests), ruff, mypy |

The digest reads what poll stores. Each matched article appears in at most one digest (posted, or retired as `skipped`), and a digest is posted at most once per date: a second run on the same date posts nothing, and a run that fails partway resumes where it stopped (see *Digest status* below). Manual runs on the **test** channel are previews: they post but record nothing.

A poll on an empty `articles` table (first deploy, or after database loss) stores its matches as `skipped` automatically and logs `the articles table is empty`, so old matches are never queued for the digest. The `seed` checkbox does the same on purpose and is still how you rebuild history; see *Restore after database loss*.

## One-time setup

1. **Discord bot.** In the Discord Developer Portal, create an application, add a bot, and copy its token. Invite it with the `bot` scope and these permissions on the digest and test channels: View Channel, Send Messages, Embed Links, Read Message History. The bot needs no privileged intents.
2. **Channel IDs.** Turn on Developer Mode in Discord, then right-click each channel → Copy Channel ID.
3. **GitHub environment.** In repo Settings → Environments, create `article-aggregator` and add:
   - secret `DISCORD_DIGEST_BOT_TOKEN`;
   - variables `DISCORD_DIGEST_CHANNEL_ID` (readers) and `DISCORD_DIGEST_TEST_CHANNEL_ID` (private test channel);
   - secret `DATABASE_URL` (step 4).
4. **Database (Neon free tier).** Create a project and copy the connection string for the **direct** endpoint: the host must not contain `-pooler`. Poll and digest share a session advisory lock, which a transaction-mode pooler can silently break. Keep `?sslmode=require`. Store it as the `DATABASE_URL` secret.
5. **First poll is a seed.** (An empty database seeds automatically, but tick the box anyway.) Feeds carry years of old posts (a live test on 2026-11-20 found 569 matches on the first poll, OpenAI's back to 2017). Before the first scheduled poll, run Actions → **Article aggregator poll** → Run workflow with **seed** ticked, so all of them are stored as `skipped` dedup history and never posted. If a scheduled poll ran first, see *Restore after database loss* below.

`workflow_dispatch` only appears in the Actions tab once the workflow file is on `main`.

## Manual run to the test channel

Actions → **Article aggregator digest** → Run workflow → `target: test`.

Locally:

```bash
cd projects/internal-tools/article-aggregator
python -m pip install -e '.[dev]'
cp .env.example .env                         # fill in values; .env is gitignored
set -a; . ./.env; set +a
article-aggregator digest --dry-run          # prints what the next digest would post; needs DATABASE_URL, writes nothing
article-aggregator digest --target test      # preview only; records nothing
```

`--target test` is a posting preview. It posts the header and the articles the next production digest would show, and writes nothing: no digests row, no article status, no final poll, no prune. It does not use up the date. If a digest row already exists for the date (any status), it posts nothing and says so. It shows only what is already stored, so the real run may include more. Use it to check the bot can post to the channel, not as a rehearsal of exactly-once behavior.

Exit codes: `0` ok (including a quiet day with no post, and a date whose digest is already posted), `1` Discord rejected a post, the run lock stayed held for 10 minutes, or a database error, `2` bad config, a missing environment variable, or a refused digest date.

`poll` and `migrate` use the same codes: `1` covers all feeds failing, and a database or migration error. `poll` exits `0` without doing anything when another poll or digest holds the run lock.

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

A seed cannot repair rows that are already stored: if a poll ran on a database that already had rows and stored matches as `pending`, they stay `pending` (the seed finds them as duplicates). Retire them with SQL: `UPDATE articles SET delivery_status = 'skipped' WHERE delivery_status = 'pending' AND digest_id IS NULL;`.

## Re-run a missed digest

Actions → **Article aggregator digest** → Run workflow, with `target` and `date` (YYYY-MM-DD in Nairobi; blank means today). Locally: `article-aggregator digest --target production --date 2026-12-03`.

- A date that is already `posted` or `empty` exits 0 and posts nothing, so rerunning is always safe.
- Only `--target production` runs or resumes a digest; `target: test` never does.
- A **future** date is refused, and so is **today before 08:30 EAT** (exit 2; the message suggests yesterday's date). Use `--date <yesterday>` for a missed run.
- GitHub sometimes starts the scheduled run hours late. A scheduled run that starts before 08:30 EAT digests **yesterday**, so a run that lands after midnight EAT finishes yesterday's digest (or exits 0 if it was already posted).
- The digest first runs one more poll, so a rerun also picks up articles published since the last poll.

## Digest status

`SELECT digest_date, status, article_count FROM digests ORDER BY digest_date DESC LIMIT 7;`

| `status` | Meaning | What to do |
|---|---|---|
| `posted` | Done. Articles not shown are `skipped`. | Nothing. |
| `empty` | No pending articles that day; nothing was posted. | Nothing. |
| `failed` | Discord rejected a message (`posted K of N digest messages, then failed`). The K messages already sent keep their IDs. | Fix the cause (the usual one is the bot's channel permissions, see *When a run fails*), then rerun the same date. It posts only the missing messages, with no second header. |
| `posting` | A run died partway (cancelled, timed out, or crashed). | Rerun the same date. It reads the bot's last 100 messages in the channel since the start of that date, records the ones that did arrive, and posts only the rest. |

If more than 100 newer messages are in the channel, an arrived message may not be found and gets posted twice; delete the duplicate by hand. `another poll or digest still holds the run lock after 600s` means a poll was stuck: rerun.

Prune runs at the end of every digest (keys unseen for 90 days, old non-pending articles nothing references, removed feeds without articles). A prune error is logged as `prune failed` and does not change the digest's status.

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

Open the failed run's log. The last `INFO article_aggregator.digest` line says how many messages and articles were posted and how many were retired. For a digest in `failed` or `posting` state, see *Digest status*.
- `feed '…' failed`: that feed was skipped (in the digest's final poll or in a poll). Persistent failures: fix or disable the feed.
- `final poll failed (all N enabled feeds failed …); digesting what is already stored`: a warning, not an error. The digest still posts what earlier polls stored. Usually a runner network problem.
- `all N enabled feeds failed; nothing stored` in a poll: usually a runner network problem; re-run the job.
- `the articles table is empty`: the poll seeded automatically, see *Restore after database loss*.
- Poll: the last `INFO article_aggregator.poll` line has the counts (feeds ok/failed, entries, matched, new, duplicates). `connection ... failed` or a timeout: check Neon's status and the `DATABASE_URL` secret. Neon suspends idle databases; the first connection after that can take a few seconds but stays inside the 10 s connect timeout.
- `migration … was edited after it was applied`: someone changed an applied file. Revert that file and put the change in a new migration.
- `Discord API returned HTTP 401`: bad token (rotate it). `403` (`Missing Access`, code 50001): the token is valid but the bot cannot see that channel. Nothing was posted if the log says `posted 0 of N`. Check in order: (1) the bot is in the server (look for it in the member list); (2) the channel's own permissions give the bot or its role View Channel, Send Messages, Embed Links and Read Message History, because private channels do not inherit server-level roles; (3) the channel ID variable was copied from a channel in the server the bot is in (not a category or server ID), and the run used the variable you meant (`workflow_dispatch` defaults to `test`). `404`: wrong channel ID.
