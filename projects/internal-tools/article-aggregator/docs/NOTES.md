# Notes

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
- CLI `--target` defaults to `test`; only the scheduled workflow posts to production.
- Exact-URL repeats within one run are dropped so the same item from two feeds isn't shown twice. Real dedup is still slice 2a.
- Feed text is escaped for Discord markdown and every message sets `allowed_mentions: {parse: []}`.
