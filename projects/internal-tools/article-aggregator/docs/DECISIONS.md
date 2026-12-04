# Decisions

## Selected stack: Python 3.12 + GitHub Actions + free-tier Postgres

| Area | Choice | Why |
|---|---|---|
| Language | Python 3.12 | Matches `benchmark-cli-tool`; the best RSS and extraction libraries are in Python. |
| Packaging | `pyproject.toml` (hatchling), `src/article_aggregator/{ingestion,discord,db,summarizer}/`, CLI `article-aggregator` | Same build backend as sibling projects; CLAUDE.md's folder split inside one importable package. |
| Feed parsing | `feedparser` | Most forgiving RSS/Atom parser available; normalizes dates, guids and summaries. |
| HTTP | `httpx` | Timeouts, size caps, conditional GET, and the same client for feeds and Discord. |
| Keyword filter, dedup, summary | Plain Python (`re`, `unicodedata`, `hashlib`, `urllib.parse`) | Deterministic and fully unit-testable; no model in the selection path. |
| Discord | Bot account + REST `POST /channels/{id}/messages` via `httpx`; `GET /channels/{id}/messages` to reconcile an interrupted digest | Works from short-lived cron jobs; `discord.py` needs an always-on gateway connection. |
| Scheduler/host | GitHub Actions cron (poll `23 */2 * * *`, falling back to `23 */3 * * *` if over the minutes budget; digest `53 5 * * *` UTC) | $0, already used in this monorepo; delay of up to ~30 min is fine for a daily digest. |
| Run exclusion | Postgres advisory lock shared by poll and digest; a separate Actions `concurrency` group per workflow | A shared Actions group would let a queued poll cancel the pending digest; the DB lock serializes them without that risk. |
| Database | Postgres via `psycopg` 3, plain SQL migrations | Serverless runs keep no local files; same driver as sibling tools. |
| DB hosting | Neon free tier | $0, scales to zero, and separate from the monorepo's existing database. |
| Config | YAML in `config/`, validated with `pydantic` | Changes go through PR review; schema errors fail CI, not the cron job. |
| Article text (later slice) | `trafilatura` + `urllib.robotparser` | Best main-text extractor; respects `robots.txt`. |
| Summaries (v1) | Plain-code truncation of the RSS summary | $0 budget; the `Summarizer` interface leaves room for an LLM later. |
| LLM (deferred) | Provider-agnostic `Summarizer` adapter | Blocked until a budget is approved; pick a model then. |
| Tests | `pytest` (unit + Postgres integration via a CI service container) | Matches the repo; deterministic logic is covered by fixture feeds. |
| Lint / types | `ruff`, `mypy --strict` on `src/` | Ruff matches the repo; mypy adds the typecheck gate this project needs. |
| Secrets | GitHub environment `article-aggregator`: `DATABASE_URL`, `DISCORD_DIGEST_BOT_TOKEN`; vars `DISCORD_DIGEST_CHANNEL_ID`, `DISCORD_DIGEST_TEST_CHANNEL_ID` (manual runs default to the test channel) | Same pattern as `discord-ingestion.yml`; nothing in the repo. |

## Slice 2b decisions (2026-12-04)

| Topic | Decision | Why |
|---|---|---|
| Empty `articles` table | `poll` treats it as `--seed` and logs a warning | The first live poll on 2026-12-02 was run without the seed box ticked and stored 411 old matches as `pending`; a digest reading the database would have posted them. |
| Scheduled digest starting before 08:30 EAT | Uses yesterday's date (`--scheduled`); manual runs keep the strict refusal | GitHub started scheduled runs hours late (some after midnight EAT); refusing them would fail the run for no reason. A digest already posted makes the late run exit 0. |
| Final poll inside the digest fails (all feeds down) | Warn and digest from what is stored | The digest reads the database; a fresh poll only adds recent items. |
| Merge timing | Build and test 2b now; merge was first held for the 7-day poll budget check, then released when that check was waived (next row) | Merging switches the live digest to the database. |
| Actions minutes budget | Not enforced while the repository is public; the 7-day check and the 350-minute limit are waived | Standard-runner minutes are free on public repositories (the billing API reports 0 for every run). If the repository goes private, a poll bills about 3 minutes (2 min 6 s rounds up), so even `23 */3 * * *` would project to about 720 min/month: reduce setup time or poll less often (about every 6 h) first. |

## Slice 2c decisions (2026-12-04)

| Topic | Decision | Why |
|---|---|---|
| What counts as a sentence end | `.`, `!` or `?` (plus a closing quote), then a space, then a capital letter or digit | Skips "e.g. the" and "vs. the" cheaply; abbreviations followed by a capital ("U.S. Government") can still cut early, which only shortens a summary. |
| Stored summary vs. raw text | `summary` holds the cleaned text; `rss_summary` keeps the raw feed HTML | The raw text stays available for later slices; the digest never needs to re-clean new articles. |
| Articles stored before 2c | Left `pending`; the digest cleans and truncates their raw summary at post time | No backfill needed; the 2c criteria call for exactly this fallback. |

## Rejected

- **TypeScript/Node on Actions.** Stronger Discord SDK, but weaker RSS parsing and article extraction, and it adds a second toolchain to a Python monorepo.
- **Cloudflare Workers + D1.** Free-plan CPU and outbound-request limits are too tight for parsing about 20 feeds plus article fetching. Worth revisiting only to host a future slash-command endpoint.
- **News APIs (NewsAPI, GNews).** Free tiers are development-only or delayed, and republishing terms are restrictive.
- **LLM in v1.** No budget. Free tiers may train on prompts and can change or end without notice.
