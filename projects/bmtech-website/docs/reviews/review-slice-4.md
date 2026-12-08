# Review: Slice 4 (core engines: ROI, scoring, scheduler)

Result: no blocking findings. `npm test` 151/151 passed, `npm run lint` clean, `npm run typecheck` clean.
Accessibility and responsiveness: not applicable (no UI in this slice).

## BLOCKING
None.

## SHOULD FIX
- src/core/scheduler/index.ts:22-24: an invalid `Date` from the clock (NaN) is not rejected. It still terminates but returns 30 slots with ids like `NaN-NaN-NaNT10:00`. Throw or return an empty list, and add a test.
- tests/unit/assessment.test.ts:77-88: band boundaries are tested only through `bandFor`. No fixture drives `scoreAssessment` to a raw sum that lands on 39/40 or 69/70 (sums 11/12 and 20/21), so rounding plus banding is not evidenced end to end.

## NIT
- docs/SPEC.md:~46: the `annualHoursSaved` formula still reads `× automationShare`. The "divided by 100" rule sits two bullets below. Write `× automationShare ÷ 100` inline.
- src/core/roi/index.ts:78: `/ 100` is applied after the multiplications. This is fine at the maximums (about 4e10) but differs slightly from the SPEC order. Harmless.
- src/core/scheduler/index.ts:45: `new TextEncoder()` is created for every character. Hoist it out of the loop.
- src/core/assessment/index.ts:44-49: a malformed question set throws, while answers return a Result. That is intentional but undocumented in SPEC.

## Criteria check
- ROI: formulas, defaults and limits match the approved clarifications. `null` payback (net <= 0) and `null` ROI (implementationCost = 0) are tested. Negative, NaN, +/-Infinity and over-max values are rejected per field. The maximums are accepted. automationShare > 100 is clamped and listed in `clamped`, and a negative value is rejected. An extremes test confirms finite output. Met.
- Assessment: bands, per-dimension scores, tie-breaking, unanswered (`missing`) and invalid answers, catalog-order agent picks and the real content are covered. Met, subject to the SHOULD FIX above.
- Scheduler: injectable clock, Thursday and Saturday/Sunday rollover, year boundary, never today, unavailable indexes 3, 7, ... 27, deterministic reference code, and `unknown` and `unavailable` selection are covered. Met, subject to the SHOULD FIX above.
- Boundaries: `src/core` imports only `core/content/schema` and `core/result`. It imports no content or concept code. The content module imports its types from core.
- No `Math.random`, `fetch`, `Date.now` or new `Date()` outside the default clock parameter. `package.json` is unchanged, so there are no new dependencies. No outbound requests.
- Content: the assessment questions and recommendations are generic, with no client names, logos or results.
- Scope: the SPEC edits record the approved clarifications only. No UI or persistence was added.


## Resolution (2026-12-08)
- SHOULD FIX invalid clock: fixed (`RangeError`, test added).
- SHOULD FIX band boundaries: no change; `scoreAssessment` fixtures at sums 0, 11, 12, 20, 21, 30 already assert score and band (`tests/unit/assessment.test.ts`).
- NITs (SPEC `÷ 100`, `TextEncoder` hoisted, throw vs Result documented): fixed.
- Final: typecheck, lint, format:check clean; 152 unit tests pass; e2e 22 passed (run before the fixes, which touch no routes).
