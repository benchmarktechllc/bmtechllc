# Review: Slice 6 (core flow harness)

Scope: uncommitted diff plus untracked `src/core/flow/`, `src/app/dev/`, `tests/unit/flow*.test.ts`, `e2e/harness*.spec.ts`.

## Evidence run

- `npm run typecheck`: clean.
- `npm run lint`: 0 errors, 4 warnings (all `no-unused-vars`, see NIT 1).
- `npm test`: 13 files, 232 tests passed.
- `npm run format:check`: clean.
- `npm run e2e`: 29 passed, 7 skipped (the skips are by design: harness specs on `root`, absent specs on `subpath`).
- Production exclusion checked by hand:
  - `e2e-dist/root` has no `dev/` folder.
  - `e2e-dist/sub/dev/harness/index.html` exists and contains the marker `bmtech-flow-harness`.
  - `BMTECH_HARNESS=1 next build`, then a plain `npm run build` with no `.next` cleanup in between: `out/dev` is absent and the marker is not in `out/` or `.next/server`. Next re-evaluates `pageExtensions`, so a stale `.next` did not leak the route.
- ESLint boundaries tried in a temp copy outside the repo:
  - core, content and ui importing `src/app/dev` are rejected.
  - harness importing `src/concepts` is rejected.
  - concept to concept is still rejected.
- Playwright at 360, 768 and 1280 on the sub-path build, with reduced motion:
  - Walked ROI, intake, assessment, result and schedule.
  - No horizontal overflow at any width (`scrollWidth == innerWidth`).
  - No outbound requests (only requests to the local server).
- Not verified: `next dev` serving the route (the e2e build uses `BMTECH_HARNESS=1`, not the dev phase). Storage-unavailable behaviour in the browser.

## Acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| Dev-only route runs ROI, intake, assessment, scheduling | Met | `e2e/harness.spec.ts:119` (full path) and `:94` (ROI) |
| Reload resume | Met | `e2e/harness.spec.ts:196`, and `:191` for the confirmed step |
| Clear my data | Met | `e2e/harness.spec.ts:223` |
| Uses only `core/` | Met | `FlowHarness.tsx` imports core, content and ui only. It reads `content/` directly, which the SPEC §6a text allows ("core/, content/ and ui/"). |
| Playwright test completes it | Met | See the rows above |
| Route absent from the production export, verified by test | Met, with a weakness | See SHOULD FIX 2 |

## Resolution (2026-12-08)

SHOULD FIX 1-5 fixed with tests (focus and step announcement, absence-test positive control, `resolveStep` for dead ends, `restoreSlot` on the confirmed step, all-store storage notice). NIT 1 (lint warnings) fixed in `eslint.config.mjs`; NIT 2 documented in DECISIONS. A Slice 5 bug found while fixing item 5 (`defaultStorage()` swallowed a throwing `window.localStorage` read, so no notice showed) was fixed in `src/core/store/index.ts` with unit and e2e tests. NITs 3-7 remain open. Results: typecheck, lint (0 warnings) and format clean; 240 unit tests; e2e 36 passed, 14 skipped by design.

## BLOCKING

None.

## SHOULD FIX

1. **Focus is lost on every step change.** `src/app/dev/harness/_harness/FlowHarness.tsx:106,195,277,315,357,400`.
   - Each step is a conditionally rendered `<section>`. Clicking "Continue" unmounts the focused button, so `document.activeElement` becomes `BODY`. I confirmed this in the browser.
   - There is no focus move to the new step heading and no polite announcement of the step (the live region is used only for "cleared").
   - A keyboard or screen-reader user loses their place at every step.
   - The harness is the reference pattern the concepts will copy. Make the heading `tabIndex={-1}` and focus it on step change, or announce the step in the live region.
2. **The absence test has no positive control.** `e2e/harness-absent.spec.ts:10,20-39`.
   - The 404 check passes for any missing path, because `serve-static` answers 404 for everything it lacks.
   - The marker scan passes if the marker string is renamed or dropped from the harness.
   - Add a check that `e2e-dist/sub` does contain `NEEDLE` and `dev/harness/index.html`, and fail otherwise. I verified by hand that it does; the test should enforce that.
   - These specs run only through `npm run e2e`, which builds first. A bare `npx playwright test` would use stale `e2e-dist`. The `existsSync` message hints at this, but nothing stops it.
3. **Flow dead ends from stored state.** `FlowHarness.tsx:349,414`.
   - A stored `step` of `result` with incomplete answers shows "Some answers are missing. Go back to the assessment." with no back control. A stored `confirmed` step with a null slot shows "No slot chosen." with no way back.
   - Both paths are reachable through a valid but inconsistent stored state, for example if one store is cleared or corrupt.
   - Guard the stored step against the data it needs (fall back to the earliest incomplete step), or add Back buttons.
4. **Slot restore is not applied on the confirmed step.** `FlowHarness.tsx:404-411`.
   - SPEC "Flow state" says the chosen slot is "restored only if `restoreSlot` finds that slot still generated and available for the current clock". Only the schedule step uses `restoreSlot` (line 68). The confirmed step shows the raw stored slot.
   - After a reload on a later day, the old slot is shown as confirmed.
   - Either apply `restoreSlot` there, or state in the SPEC that a confirmed booking is shown as stored.
5. **Store fallback UI is untested and partial.**
   - The notice reads only `stores.step.status` (`FlowHarness.tsx:49-53`). The other four stores' statuses are ignored, so a `full` or `corrupt` failure on another slice is not surfaced.
   - No e2e or unit test covers the `role="alert"` notice, Dismiss, or hydration with unavailable storage (SPEC §6b).
   - Add one e2e test with `localStorage` access blocked (via `addInitScript`) that checks the notice, that the flow still works in memory, and that Dismiss hides it.

## NIT

1. **Four lint warnings.** `e2e/harness-absent.spec.ts:6`, `e2e/harness.spec.ts:55` (`_b`), `tests/unit/flow.test.ts:42` (`_p`) and `:67` (`_g`).
   - The `_` prefix is not whitelisted in `eslint.config.mjs`. Either set `argsIgnorePattern` and `varsIgnorePattern: "^_"` (and `ignoreRestSiblings`) once in config, or avoid the pattern.
   - For the fixtures, use `test.beforeEach(async ({}, testInfo) => ...)` with an eslint-disable, or `({ page: _ }...)`. For the rest-sibling cases, use `ignoreRestSiblings: true`.
   - Do not leave warnings, because the next slice will add more.
2. **`src/core/flow/stores.ts:1` imports runtime content.** The other two core modules import only types (`core/assessment/index.ts:1`, `core/simulation/index.ts:1`).
   - This is a deliberate trade-off and nothing is leaked. The ids come from content, so validation tracks the data.
   - It is a deviation from the types-only pattern and a precedent for core depending on content data.
   - Neither DECISIONS nor SPEC mentions it. Either say so in DECISIONS (Architecture: "core may import content runtime data only in `core/flow/stores.ts`"), or inject the id lists as parameters. That would match `isIntakeAnswers(x, industryIds, functionIds)`, which already takes them.
   - `createFlowStores` would then take them as arguments and `core/` would stay free of content data.
3. **`BMTECH_HARNESS=1` is the only guard against shipping the route.** `next.config.ts:15-21`.
   - If a CI or deploy environment ever sets it, the route ships silently. `bmtech-website-preview.yml:36` and `deploy-pages.yml:51,62` do not set it today.
   - Cheap hardening: add a post-build check or a `prebuild` assertion that `out/dev` is absent. The absence test only runs under `npm run e2e`, and the CI e2e job covers it today.
4. **The ROI "Continue" re-parses the fields and writes them back** (`FlowHarness.tsx:182-188`). This is correct but redundant with the per-keystroke writes at line 125. Fine for a harness.
5. **Result/ROI are `aria-live`-less.** `FlowHarness.tsx:136`. The ROI results update on typing with no polite announcement. Acceptable for a harness; carry the decision into the concept ROI page.
6. **Schedule list is 30 unlabeled-group buttons** (`FlowHarness.tsx:363-381`). Group by day, with a heading or `aria-label`, in the real UI. Out of scope here.
7. **`e2e/harness.spec.ts:9-48`** is a "SELECTOR CONTRACT" comment addressed to "frontend-dev". Reword it as plain documentation, or trim it.

## Checked, no issue

- No new dependencies (`package.json` unchanged; `@axe-core/playwright` was already there).
- No `dangerouslySetInnerHTML`, no secrets, no outbound requests.
- Hydration: `useSyncExternalStore` with server snapshots, plus a `hydrated` flag. Slots are generated client-side only, with an injectable clock, and `page.clock.setFixedTime` is honoured.
- `<SimulatedBadge />` on the ROI results, result, schedule and confirmed steps.
- Page has `robots: noindex`. SPEC and DECISIONS match the code (page file name, env var, ESLint zones, `.next` clearing in `build-e2e.mjs`).
- The two diffs to `eslint.config.mjs` and `next.config.ts` are in scope for this slice. CI workflows and `.github/` are untouched.
