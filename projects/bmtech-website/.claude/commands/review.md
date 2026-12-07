---
description: Fresh-eyes review of the current slice's diff
argument-hint: <slice number>
---

Review the uncommitted changes for slice $ARGUMENTS with fresh eyes. Give the reviewer the diff and the slice's acceptance criteria, not your own conclusions.

Check:

- Each acceptance criterion in `docs/TASKS.md` is met and evidenced by a test or observed behavior.
- Correctness, edge cases and failure behavior (SPEC §6a, §6b).
- Accessibility: keyboard operation, focus, labels, contrast, reduced motion.
- Responsiveness at 360, 768 and 1280px.
- Security: no outbound requests, no unsafe HTML, no secrets, no new dependencies without justification.
- Boundaries: no cross-concept imports; simulated and illustrative content is labelled.
- Scope: nothing from the slice's **Out of scope**.
- Docs and code agree.

The reviewer must not modify application files. Write findings to `docs/reviews/review-slice-$ARGUMENTS.md`, grouped as BLOCKING, SHOULD FIX and NIT, each with file and line. Show the BLOCKING items and wait for approval.
