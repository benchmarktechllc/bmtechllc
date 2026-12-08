# Review: Slice 10

## Part 1 (ROI)

Scope reviewed: git diff plus untracked `src/app/blueprint/assess/`, `src/concepts/blueprint/assess/`, `e2e/blueprint-assess.spec.ts`, `tests/unit/blueprint-assess-format.test.ts`. Static read only; e2e not run. Checked clean: no cross-concept imports, no network calls, Latin-1 copy (grep for chars above U+00FF found none), Simulated badge on results, defaults and formulas match SPEC §6a, hydration (server snapshots are defaults, `hydrated` gate), focus not moved on first load, `clearAll` used for clear.

### BLOCKING
None.

### SHOULD FIX
1. `src/concepts/blueprint/assess/useAssessFlow.ts:91` (`clear`): the live message is the same string on a second clear, so React sees no text change and a screen reader announces nothing the second time. Also `setLive` is not reset by `go`, so a stale "Your data has been cleared." persists. Fix: clear the message first and set it in a later tick, or append a keyed child, or alternate a zero-width-free toggle (for example a counter-keyed `<span>`).
2. `src/concepts/blueprint/assess/RoiStep.tsx:112-116`: the clamp note has no `role="status"`/live region, so the clamp is silent to screen readers (the value silently changes to 100 on blur at line 54-56). Put it in a persistent polite region, or move focus-neutral announcement into the shared live region.
3. `src/concepts/blueprint/assess/RoiStep.tsx:42`: when any other field is invalid, `r` is null, so `clamped` is unknown and the note disappears for a typed value of 150 until blur sets `clampKept`. Derive the clamp from `parseRoiField(rawFor("automationShare")) > ROI_LIMITS.automationShare` instead of the compute result, so it does not depend on other fields.
4. `src/concepts/blueprint/assess/RoiStep.tsx:117` and `:99-107`: when a field is invalid the results block vanishes with no text explaining why, and error paragraphs are not announced (no live region, only `aria-describedby`). Add a short "Fix the highlighted fields to see your estimate." message, and consider `aria-live` on the error container or a summary in the shared status region.
5. `src/concepts/blueprint/assess/useAssessFlow.ts:95-99` (`setRoiField`): the store is written with negative or over-maximum values (for example people 99999999, hourlyCost -3). This matches `isRoiInputs`, so it reloads, but it persists values the engine rejects, and the clamp duplicates `ROI_LIMITS.automationShare` as a literal `100`. Import `ROI_LIMITS.automationShare` (or have `core/roi` export a `clampRoiField`) so the rule lives in one place. Consider not persisting invalid values at all (current e2e "survive reload" does not cover this).
6. Part 1 has no way forward: `RoiStep` has no Continue/Next control, so `go("intake")` is unreachable and the placeholder branch at `AssessFlow.tsx:218-232` is dead for users. Acceptable if Part 2 adds it; confirm that is the plan and that the e2e contract is updated then.

### NIT
1. `src/concepts/blueprint/assess/useAssessFlow.ts:68`: `generateSlots()` is memoised on `hydrated` only, so a tab left open past midnight keeps stale slots. Also `scoreAssessment`, `generateSlots`, `restoreSlot` and the intake/answers/slot stores are Part 2 scope in a Part 1 change; harmless, but it widens what was reviewed. `formatSlotDate` in `format.ts:39-48` is likewise unused by Part 1.
2. `src/concepts/blueprint/assess/format.ts:34-37`: `formatPercent` rounds to whole percent, so 0.4% shows "0%" and 99.5% shows "100%"; `formatMonths` does not group thousands (`123456789.0`). Fine for fixtures, odd at extremes.
3. `src/core/roi` `parseRoiField` uses `Number()`, which accepts "0x10", "1e3" and " 5 ". Not wrong, but the "plain number" doc comment overstates it; an e2e or unit case would pin the intent.
4. `src/concepts/blueprint/assess/AssessFlow.tsx:196-205`: the storage notice is a `role="status"` region inserted after hydration, which many screen readers do not announce on insertion; and it is the second `role="status"` on the page next to the live region at line 207. Render the container always and fill it.
5. `src/concepts/blueprint/assess/RoiStep.tsx:31-35`: local `raw` state persists across store changes (for example a store reset that does not remount). It works because `clear` bumps `resetKey`, but any future reset path must do the same; a comment would help.
6. `docs/SPEC.md` §6a Blueprint shell paragraph still says `available` is true only for built pages "(Slice 8: Catalog)" and describes `prefetch={false}` until pages exist; update with Slice 10 (docs sync rule). The SPEC also does not yet mention the formatters module or the `/blueprint/assess/` Part 1 UI behavior (clamp note, raw text retention).
7. `e2e/blueprint-assess.spec.ts`: no test for the second "Clear my data" announcement (SHOULD FIX 1), the clamp note with another invalid field (SHOULD FIX 3), or the storage-fallback notice and Dismiss. The header comment says the notice is "not tested here"; SPEC requires it, so add it in Part 2 at the latest.

## Part 2 (intake, assessment, result)

Scope reviewed (static read, e2e not run): `src/concepts/blueprint/assess/{useAssessFlow.ts,AssessFlow.tsx,IntakeStep.tsx,AssessmentStep.tsx,ResultStep.tsx,StepProgress.tsx}`, `src/content/assessment/index.ts` diff, `src/core/flow` (resolveStep, validators, stores), `e2e/blueprint-assess-intake.spec.ts`.

Checked and clean: no cross-concept imports (only `core/`, `content/`, `ui/`); no chars above U+00FF in the assess folder or content/assessment; no network calls. `announce()` timer is cleared on unmount (`useAssessFlow.ts:94`) and on re-announce (line 90), so no late `setLive` after unmount. The write-back effect (lines 81-83) cannot loop: after `set(step)` the store value equals `step`, so deps settle. `Store.set` updates in-memory data even in memory mode, so a failed write cannot leave `storedStep` stale and re-fire the effect. It is gated on `hydrated`, so it never overwrites a stored step with the server default. It only writes when `resolveStep` downgrades, so a valid stored step is never replaced. The focus hook (35-46) sets `prev` only after hydration, so first load does not steal focus, and the callback ref is stable. Clear: `IntakeStep`/`AssessmentStep` local error state unmounts with the step change to roi, and `RoiStep` is keyed on `resetKey`, so no stale errors survive. Result links use `next/link`, which adds basePath and the trailing slash (`trailingSlash: true`), and the `[slug]` catalog route exists. Fieldset/legend is correct for the radio groups; the intake selects are correctly label-associated (fieldset not needed).

### BLOCKING
None.

### SHOULD FIX
1. `src/concepts/blueprint/assess/IntakeStep.tsx:32,63-83`: `missing` is only recomputed on submit. After the user fixes a field the alert still lists it and the select keeps `aria-invalid="true"` and `aria-describedby`, so a screen reader reports a valid field as invalid. Once an error has been shown, derive `missing` live from `intake` (keep a `submitted` flag), or at least clear a field's entry in the `select` `onChange`.
2. `src/concepts/blueprint/assess/AssessmentStep.tsx:20-29,40-51,60`: same staleness for `unanswered` (the "N questions are unanswered" count never drops as answers are given), and no individual fieldset is flagged. With ten questions across five groups, only the first is focused; the others carry no `aria-invalid`, no per-question message and no visual marker. Derive the unanswered set live after the first submit and add a short message plus `aria-describedby` on each unanswered fieldset.
3. `e2e/blueprint-assess-intake.spec.ts` (whole file): carried over from Part 1 item 7, still not covered: a second "Clear my data" announcement, Clear pressed on the intake/assessment/result steps (returns to ROI, no stale intake error or answers), the persisted downgrade (seed result with partial answers, reload after the downgrade, complete the missing data, assert you land on the next step and not past it), and the live-region text after Back/Edit. The Part 1 items 1 and 3 fixes are therefore unverified here too. Not a defect in the app, but the new write-back effect (`useAssessFlow.ts:81-83`) is the riskiest new logic and has no direct test of the reload-after-downgrade path.

### NIT
1. `src/concepts/blueprint/assess/useAssessFlow.ts:89-93,96-103`: on a step change the heading takes focus (screen readers read "Intake, heading") and 80 ms later the live region says "Step 2 of 6: Intake", so the change is announced twice. Pick one, or keep both deliberately and note it in SPEC.
2. `src/concepts/blueprint/assess/useAssessFlow.ts:35-46,110-114`: Clear from any step other than ROI changes the step, so heading focus jumps from the Clear button to the ROI h2, and the "cleared" message arrives later. Defensible (the content disappeared) but worth a line in SPEC or a test so it is intentional.
3. `src/concepts/blueprint/assess/AssessFlow.tsx:17-27`: the storage notice is still a second `role="status"` next to the live region (Part 1 SHOULD FIX 4, unchanged).
4. `src/concepts/blueprint/assess/StepProgress.tsx:4-11` duplicates the titles in `useAssessFlow.ts:19-26` (`STEP_TITLES`), with different wording ("ROI" vs "ROI calculator", "Schedule" vs "Book a call"). Reuse one map or document the intent.
5. `src/concepts/blueprint/assess/AssessmentStep.tsx:68`: `key={o}` assumes unique option text within a question; use the index (the value is already `i`).
6. `src/concepts/blueprint/assess/ResultStep.tsx:93-103`: `intake.teamSize` and `intake.goal` render blank if null. Unreachable through `resolveStep`, so fine, but a defensive fallback would cost nothing.
7. `docs/SPEC.md`: still needs Part 2 behavior (intake/assessment error handling, result content, persisted downgrade, announcement and focus rules) per the docs-sync rule. Part 1 SHOULD FIX 6 stands.

## Final review (whole slice)

Scope: all uncommitted changes (docs, lighthouserc, Blueprint nav/home/shell/rail, content/assessment, all of `src/concepts/blueprint/assess/`, `src/app/blueprint/assess/`, four `e2e/blueprint-assess*.spec.ts`, two new unit tests, `blueprint-nav.test.ts`). `package.json`, `package-lock.json` and `.github/` are unchanged (no new dependencies). Grep of `src/concepts/blueprint` and the assess route finds no `fetch`, `sendBeacon`, `WebSocket`, `dangerouslySetInnerHTML`, no import from `control-room` or `app/dev`.

Commands run: `npm run typecheck` clean; `npm run lint` clean; `npm test` 23 files, 321 tests passed; `npm run format:check` clean; `npm run e2e` 344 passed, 14 skipped (root and `/preview/e2e` sub-path projects). Not run: Lighthouse. Not done: the 768 px screenshots (the attempt to serve `out/` for a Playwright script was refused by the permission system, so I did not work around it). 768 is therefore still unverified visually; the layout uses `sm:` (640) and `lg:` (1024) breakpoints only, so 768 takes the two-column form grid with the drawer nav, and e2e overflow checks cover 360 and 1280 only.

### Earlier items: status
Part 1 SHOULD FIX 1 (second clear announcement): fixed (`useAssessFlow.ts:90-94` empties then sets after 80 ms; `blueprint-assess-extra.spec.ts:48`). 2 (clamp note live): fixed (`RoiStep.tsx:126-131`, `role="status"`). 3 (clamp independent of other fields): fixed (`RoiStep.tsx:49-50`). 4 (invalid note): fixed (`RoiStep.tsx:132-136`); error paragraphs themselves are still not announced individually, acceptable because the status note is. 5 (single limit): fixed (`useAssessFlow.ts:118-123`, `RoiStep.tsx:34`). 6 (no way forward): fixed (Continue button).
Part 1 NIT 1 (slots memo stale across midnight): open. 2 (rounding at extremes): open, harmless. 3 (`parseRoiField` accepts "0x10", "1e3"): open, in `core/roi`. 4 (storage notice): container is now always rendered, so insertion is announced (fixed in effect), but it is still a second `role="status"` (`AssessFlow.tsx:184`): open, trivial. 5 (reset comment): fixed (`RoiStep.tsx:38`). 6 (SPEC sync): fixed. 7 (missing e2e): fixed (extra spec, storage notice in intake and schedule specs).
Part 2 SHOULD FIX 1 and 2 (live error lists, per-question message): fixed (`IntakeStep.tsx:243-244`, `AssessmentStep.tsx:336-338,383,389-393`). 3 (missing e2e): fixed (`blueprint-assess-extra.spec.ts:76,94,116`). Part 2 NIT 1 (double announcement on step change): open by design, now documented in SPEC. 2 (Clear focus jump): fixed by documentation. 3: same as Part 1 NIT 4. 4 (title maps): fixed (`STEP_TITLES` shared). 5 (`key={o}`): fixed (`key={i}`). 6 (null fallback): fixed ("Not chosen", `ResultStep.tsx:103,105`). 7 (SPEC): fixed.

### Acceptance criteria
- ROI fixtures, intermediate values and formula shown, inline errors, reload persistence, keyboard: met (`blueprint-assess.spec.ts:96,126,173,186`; `format` unit tests).
- Intake and assessment persistence, blocking, fixtures per band, storage-unavailable notice with in-memory completion: met (`blueprint-assess-intake.spec.ts:305,363,466`; `blueprint-assess-schedule.spec.ts:361`).
- Scheduler with injected clock (Playwright clock; Wednesday and Friday cases), on-screen confirmation, no outbound requests (request listener asserts same-origin GET only, `schedule.spec.ts:407-429`), clear-my-data over both concepts' keys and unrelated keys kept (`schedule.spec.ts:321`): met.
- Journeys 3 and 4 on desktop and mobile, journey 4 by keyboard (`schedule.spec.ts:389,407,432`): met.
- "`available: true` and `prefetch` removed for Assess": met for `available` and the home link; the rail Assess link still has `prefetch={false}` (see SHOULD FIX 1).
- Out of scope (submission off the device): respected.

### BLOCKING
None.

### SHOULD FIX
1. `src/concepts/blueprint/shell/RailNav.tsx:23-25`, `src/concepts/blueprint/shell/BlueprintShell.tsx:7`: `prefetch={false}` is now unconditional on every rail link and the brand link, and these are Slice 7 files. This contradicts the literal acceptance ("prefetch removed for Assess") for the rail Assess link and makes `BlueprintNavItem.available` meaningless in the shell. The reasoning in the code comment and SPEC (production prefetch sends same-origin HEAD requests that the GET-only journey assertion rejects) is plausible and the e2e run passes with it, but I did not independently verify the HEAD claim. The change is a deviation from the stated acceptance and it touches shared shell behavior, so it needs explicit user approval. Cheaper alternative to weigh: have the journey 4 request assertion allow same-origin HEAD (the "nothing leaves the device" claim is about origin and bodies, which it also checks), and restore `prefetch={item.available ? undefined : false}`. Whichever is chosen, record it as a decision.
2. `docs/DECISIONS.md:34` (the Slice 7 `prefetch={false}` entry) still says "Per-item via `available` since Slice 8; remove it for the remaining items as pages land". Now false. The new Slice 10 entry (line 35 area) does not mention the prefetch deviation at all; SPEC does. Update DECISIONS in the same change, per the docs-sync rule.
3. `src/concepts/blueprint/assess/useAssessFlow.ts:71`: `generateSlots()` is memoised on `hydrated` only (Part 1 NIT 1, raised here because the scheduler is now live). A tab open overnight offers slots from yesterday and, since `restoreSlot` checks against the same stale list, never self-corrects. Low likelihood for a prototype, so it can be logged for Slice 11 instead.

### NIT
1. `src/concepts/blueprint/nav.ts:7`: the `available` doc comment ("unavailable links lead to the Blueprint 404 and are not prefetched") is stale: all six are available and prefetch does not depend on it.
2. `src/concepts/blueprint/assess/AssessFlow.tsx:184`: second `role="status"` region beside the live region at line 194 (carried over).
3. `src/concepts/blueprint/assess/ScheduleStep.tsx:289`: after a failed confirm, focus goes to the first enabled radio, which is also the one that becomes checked in some browsers on arrow keys; fine, but the alert is not what has focus, so the message relies on `role="alert"` announcement only. Acceptable.
4. `src/concepts/blueprint/assess/StepProgress.tsx:19`: progress list has `aria-current="step"` but is a plain `ol`; fine, noted only because the mobile layout wraps it to several lines at 360 px.
5. 768 px was not screenshotted by anyone so far; add 768 to the Slice 11 responsive pass (the SPEC criterion lists 360, 768 and 1280).
6. `tests/unit/blueprint-assess-format.test.ts` and the e2e specs are Part-by-part files (`-extra`, `-intake`, `-schedule`); consider merging in Slice 11 for discoverability. No functional impact.

Counts: BLOCKING 0, SHOULD FIX 3, NIT 6.
