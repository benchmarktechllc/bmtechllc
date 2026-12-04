# Notes

## 2026-12-04 (later): budget check waived, merge hold lifted

The repository is staying public, so Actions minutes are free and the 7-day budget check (and its 350-minute limit) is waived; see DECISIONS.md. This **supersedes** the "wait for the budget check" steps in the notes below. `DATABASE_URL` is confirmed in the `article-aggregator` environment, so PR #75 (2b) is ready to merge; then merge #76 (2c; retarget it to `main` if GitHub does not). After the first database-backed digest, check the production channel and rerun the same date: the second run must post nothing.

If the repository ever goes private: a poll bills about 3 minutes per run, so the minutes budget, the poll cadence and the setup time of the poll job all need redoing first.

## 2026-12-04: Slice 2c built on `feat/article-aggregator-slice-2c`, not merged

Stacked on `feat/article-aggregator-slice-2b` (PR #75). Merge 2b first, then retarget or rebase the 2c PR onto `main`. No migration. New `summarizer/` package (`Summarizer`, `PlainSummarizer`, `summarize_safely`), `summarize_text` in `ingestion/text.py`, `store_match` and `run_poll` take an optional `summarizer`. The digest posts `summary` when `summary_status` is not `pending`; `none` posts title and link only; `pending` (everything stored before 2c, including the polls between 2a's merge and this slice) keeps the old behaviour.

PR #76 is open, stacked on #75. Next steps: after both merge, slice 3 (feed resilience and operator visibility) is the most useful next one given the scheduled-run flakiness. Slice 4 adds article-text summaries and re-opens the minutes budget.

Known limits: a sentence end followed by a capitalised abbreviation ("U.S. Government") can cut a summary early; it only shortens it. A summary that was stored never gets re-cleaned, so a later change to the cleaner affects new articles only.

## 2026-12-04: Slice 2b built on `feat/article-aggregator-slice-2b`, not merged

Slice 1 is done (scheduled production digests 47044276201 and 47280966351 posted; TASKS.md ticked). 2b follows SPEC *Digest procedure* step by step. New: `db/digests.py` (rows, snapshot, per-message IDs, prune), `run_lock` (waits up to 10 min), Discord `list_messages` and `bot_user_id` (for reconciling an interrupted run), `digest --date` and `--scheduled`, a `date` input on the digest workflow. Slice 1's 24 h window and in-run URL dedup are gone; `digest --dry-run` now needs `DATABASE_URL` and prints the next snapshot without writing.

Next steps, in order:
1. Record the 7-day poll budget check (around 2026-12-09). GitHub started only 1 scheduled poll in the first ~42 h, so there may be few data points. The repo is public, so the billing API shows 0 minutes; a private repo would bill about 3 min per poll (2 min 6 s rounds up).
2. Open the 2b PR and merge it only after step 1. Tick the Self-review boxes yourself.
3. Before merging, confirm the `article-aggregator` environment has `DATABASE_URL` (the digest workflow now uses it). After merging, the next scheduled digest is the first database-backed one: only articles stored since 2026-12-02 are pending, so expect a small first digest. Check the production channel, then a rerun of the same date should post nothing.
4. Then slice 2c (plain-code summaries).

Decisions made this session: automatic seed on an empty `articles` table; scheduled digest before 08:30 EAT uses yesterday; a failed final poll is only a warning; digest workflow `timeout-minutes` 5 → 15.

Found and fixed: `test_poll_exits_quietly_when_the_lock_is_held` (slice 2a) failed about 1 run in 10 because Postgres releases a closed session's advisory lock slightly after `close()` returns; the test now retries for up to 5 s.

Proposed CLAUDE.md gotchas (not added; your call):
- The first poll on an empty database seeds automatically; a seed cannot fix rows already stored as `pending` (use the SQL in RUNBOOK).
- A scheduled GitHub run can start hours late; never assume it runs at its cron time.
- Integration tests need `TEST_DATABASE_URL` (a throwaway Postgres); without it 49 tests skip, so run them before saying a task is done.

## 2026-12-02: Slice 2a merged (PR #74), Neon set up, dedup history seeded

State: PR #74 merged to `main` (58a0833); CI green (142 tests incl. Postgres). Neon project created (direct endpoint), `DATABASE_URL` set in the `article-aggregator` environment. Database holds 411 articles, all `skipped` (dedup history only).

What happened on the first poll:
- Run 46915865904 (workflow_dispatch) was started with **seed unticked**, so it stored 411 matches as `pending` (feeds ok=10, entries=2945, matched=412, new=411, duplicates=1).
- Run 46918511196 re-ran with seed ticked: new=0, duplicates=412. **A seed cannot repair rows that already exist** (dedup hits are left alone), so it changed nothing.
- Fixed by hand in the Neon SQL editor: `UPDATE articles SET delivery_status = 'skipped' WHERE delivery_status = 'pending' AND digest_id IS NULL;` (411 rows). Verified with `SELECT delivery_status, count(*) FROM articles GROUP BY 1;` → 411 skipped.

Gotchas to carry forward:
- The seed checkbox defaults to **off**. The first poll on an empty database must have it ticked; check the log for `poll (seed):`. This is more evidence for the open 2b decision below: treat an empty `articles` table as `--seed` automatically.
- Billed minutes for the first poll runs were not recorded (the timing API returned 0 ms; read them from the run summary page). Wall-clock was about 2 min 12 s, mostly setup.

Still open:
1. Slice 1 digest: scheduled runs on `main` already exist (11-28 failure, 11-29 success, 11-30 failure, 12-02 00:28 failure; manual test run 46866416101 succeeded 12-02). Failure cause not yet found (logs were not retrievable); check the production channel's bot permissions and what the 11-29 run posted. Record a scheduled run's ID and billed minutes, then tick slice 1.
2. 7-day budget check on scheduled polls (median/max billed minutes, monthly projection; over 350 → cron `23 */3 * * *`).
3. 2b decisions: automatic seed when `articles` is empty (recommended) vs. ignoring old articles in the snapshot.

## 2026-11-20: Slice 2a built, not yet live

Branch `feat/article-aggregator-slice-2a` (from `origin/main`, where slice 1 is merged). Committed locally; not pushed, no PR yet.

Next steps, in order:
1. Slice 1 live runs (still open): test-channel dispatch, then first scheduled run; record run IDs and billed minutes.
2. Push the branch and open the PR. CI now starts a `postgres:16` service; integration tests fail (not skip) in CI if `TEST_DATABASE_URL` is missing.
3. Neon setup per `docs/RUNBOOK.md` → *One-time setup* steps 4–5: **direct** endpoint (no `-pooler`), `DATABASE_URL` secret, then a manual poll with **seed** ticked **before** the first scheduled poll.
4. After 7 days of scheduled polls: median/max billed minutes per poll and the monthly projection (polls + digests + CI) in the PR or an issue. Over 350 → cron `23 */3 * * *` before 2b. The poll itself takes ~4–5 s; setup (checkout, pip install) will dominate.
5. Then slice 2b.

Decisions made this session:
- `psycopg[binary]>=3.2,<4` added (approved). No other new dependencies.
- Integration tests read `TEST_DATABASE_URL`, not `DATABASE_URL` (deviation from the TASKS wording), so a `.env` holding the production URL can never be used by pytest. Each test creates and drops its own `aa_test_*` schema.
- `normalize.py` lives in `ingestion/` (pure functions); the DB dedup writes are in `db/store.py`.
- On a dedup hit, only the keys that were hits get `last_seen_at` refreshed. A stale (> 7 days) title key on the same entry is left alone because it still belongs to the older article. Keys the entry has but the DB lacks (e.g. a second feed's guid) are not added: SPEC says a hit skips the entry.
- `migrate` records a sha256 per file and refuses to run if an applied file was edited or removed (enforces the "never edit applied migrations" rule).
- The poll workflow runs `migrate` before every poll, so merged migrations deploy themselves at the next poll. `workflow_dispatch` has a `seed` checkbox.
- Poll stores matches regardless of age (no 24 h window; SPEC has none). Undated entries are stored with `published_at` NULL.
- `rss_summary` stores the raw feed HTML uncapped; slice 2c strips it. Revisit if Neon's 0.5 GB fills up (90-day prune lands in 2b).

Open questions for 2b:
- If a scheduled poll ever runs on an empty database before the seed (first deploy or after DB loss), every historical match is stored `pending` and the first 2b digest would post the 10 "best" of them, possibly years old. Options: poll treats an empty `articles` table as `--seed` automatically, or the 2b snapshot ignores articles older than N days. Needs a decision; not in SPEC.
- Title-suffix stripping follows SPEC literally (` - ` and ` | ` only). En/em-dash suffixes (` — The Verge`) are not stripped; worth adding if duplicates show up in real data.

## 2026-11-18: Slice 1 built, not yet live

Next steps, in order:
1. Done: real feeds and 20 keywords are in `config/`, arXiv capped at 2 per digest (`max_per_digest`). Live dry run 2026-11-18: 7/10 feeds ok, 159 matches in 24 h, of which 154 from arXiv. Volume is far above the 5–30/day assumption, almost all arXiv.
   Later the same day: digest raised to 10 articles; arXiv and TechCrunch capped at 2; dead feeds replaced (LangChain `www.langchain.com/blog/rss.xml`, InfoQ `feed.infoq.com/ai-ml-data-eng/news/`, Anthropic via an unofficial GitHub mirror). Dry run: 10/10 feeds ok, 167 matches, LangChain took 6 of 10 slots, so it may need a cap too.
   Then: LangChain capped at 3; digest posts a header message plus one message per article, with the client pacing itself from Discord's rate-limit headers. Dry run: 9 articles (every feed with matches hit its cap). Slice 2b's crash recovery in SPEC.md was redesigned for per-message IDs. The "+N more" line was dropped: it was mostly arXiv overflow and gave readers nothing to act on.
2. Owner setup per `docs/RUNBOOK.md` → *One-time setup*: Discord bot, test + production channels, GitHub environment `article-aggregator`.
3. Open the PR (CI runs `article-aggregator.yml`), merge to `main`.
4. Actions → *Article aggregator digest* → Run workflow, `target: test`. Record the run ID in the PR.
5. Wait for the first scheduled run (05:53 UTC). Record its run ID and billed minutes. Then tick slice 1 done in TASKS.md.
6. Start slice 2a (Postgres on Neon, poll job, dedup).

Decisions made this session:
- Layout: CLAUDE.md's folder split inside one package, `src/article_aggregator/`.
- Dependencies approved: feedparser, httpx, pydantic, PyYAML; dev: pytest, ruff, mypy, types-PyYAML.
- CLI `--target` defaults to `test` (test = preview, writes nothing); only the scheduled workflow posts to production.
- Exact-URL repeats within one run are dropped so the same item from two feeds isn't shown twice. Real dedup is still slice 2a.
- Feed text is escaped for Discord markdown and every message sets `allowed_mentions: {parse: []}`.
