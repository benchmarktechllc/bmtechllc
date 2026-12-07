---
description: Start a TASKS.md slice with the per-slice routine
argument-hint: <slice number>
---

Start Slice $ARGUMENTS from `docs/TASKS.md`.

1. Read `docs/NOTES.md`, then the slice in `docs/TASKS.md` and the SPEC and DECISIONS sections it cites. Check that every slice in its **Depends** line is complete; if not, stop and say so.
2. Inspect the repository's actual state before planning. Do not restructure existing work without justification.
3. Have the architect agent produce a short plan: files, contracts, risks. Show it and wait for approval of anything architectural.
4. Have the quality-engineer write the tests first, from the slice's acceptance criteria.
5. Have the frontend-dev implement until the tests pass. Keep to the slice's **Out of scope**.
6. Run lint, typecheck, unit and e2e. Report the real results.
7. Run `/review`, write findings to `docs/reviews/review-slice-$ARGUMENTS.md`, and show them.
8. Update `docs/NOTES.md`, `lessons.md` if warranted, and any SPEC or DECISIONS text the slice changed.
9. Stop and wait for approval. Do not commit.

Keep agent outputs concise.
