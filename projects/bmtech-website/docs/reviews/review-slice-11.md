# Review: Slice 11 (Blueprint quality gate), uncommitted changes

Reviewed by reading the diff, new specs and source. The full e2e and Lighthouse were not rerun.

## BLOCKING

1. `e2e/blueprint-objectives.spec.ts:75-82` (objective 3, "see a simulated agent demo") can pass without the demo running.
   - The final assertion is `[data-simulated]:visible`.
   - `AgentRunDemo.tsx:52` renders the `SimulatedBadge` as soon as the page loads, before the button is clicked. The test would pass even if "Run simulated demo" did nothing.
   - Assert the outcome instead: `getByText("Simulated run started.")` or `Simulated run complete.` (`AgentRunDemo.tsx:107-110`), or the `Run ID:` text.

## SHOULD FIX

1. `e2e/blueprint-assess-midnight.spec.ts:25` has a timezone bug. `new Date("2027-03-03T23:59:50")` has no `Z`, so Node parses it in the host's local timezone.
   - The page is pinned to UTC (line 14), so on any non-UTC host or CI runner the fake clock is not 23:59:50 UTC.
   - The "does not fire early" test can then land in a different place, and the slot values `2027-03-04T10:00` and `2027-03-05T10:00` can shift.
   - Use `"2027-03-03T23:59:50Z"`.
2. No Lighthouse or screenshot evidence is persisted.
   - The mobile 90/95 criterion rests on `lighthouserc.json`, but nothing in the diff shows `npm run lhci` was run and passed, including the 404 page.
   - `e2e-screenshots/` is gitignored, so the 360/768/1280 evidence is not kept. Record the real lhci scores in the report or in NOTES.
3. Security scan gaps in `tests/unit/security.test.ts`.
   - `stripComments` (line 123) also strips `//...` that follows a quote, such as `"//cdn.example/x.js"`. Protocol-relative URLs are therefore invisible, and the `https?://` rule misses them.
   - Not scanned: `<script`, `<iframe`, `<img/link src=` pointing at external hosts, `javascript:` hrefs, `target="_blank"` without `rel`, `import(` of URLs, `new Image`, `navigator.*`.
   - The scan covers only `src/`, not `scripts/` or `next.config.ts`.
   - I did check by hand that the built `out/blueprint` HTML has no `http(s)://` URLs, and `next/font` is `local` only. The runtime guard in `e2e/fixtures.ts` does cover network requests.
   - Add a `//host` rule that runs before comment stripping, and add `<script|<iframe|javascript:`.
4. `e2e/blueprint-quality.spec.ts:159,176-193`: `blueprint/nope/` is checked only for one `h1` and axe results.
   - If the server fell back to a non-Blueprint 404, the test would still pass.
   - Assert `res.status() === 404` and the Blueprint heading, as `blueprint-shell.spec.ts:161` does.
5. `e2e/blueprint-objectives.spec.ts:119-123` (objective 8): the test does not assert the URL or the credibility content, only that `#credibility` is visible.
   - Objective 5 has the same weakness: it counts the rail click and the case-study click, but only checks that some illustrative label is visible.
   - Add `toHaveURL(/blueprint\/work/)` and an `[data-illustrative]` assertion within `#credibility`.
6. Lighthouse coverage samples one detail page per dynamic route.
   - Only `lead-qualifier`, `healthcare`, `calmer-support-queue` and `guardrails-that-help` are collected.
   - The other detail pages (3 more case studies, plus other agents, industries and articles) are not covered, although "every Blueprint route" is the criterion. Either list them all or log the sampling as a decision in DECISIONS.

## NIT

1. `lighthouserc.json` matrix is correct:
   - `/blueprint/` is an unanchored regex that matches every Blueprint URL, including `/blueprint/404.html`.
   - The loose pattern matches only `/index.html` and `/control-room/index.html`.
   - No collected URL is left without assertions.
   - The pattern is not anchored (`/blueprint/` would also match a Control Room URL that contained that substring). Low risk, but an anchored `^https?://[^/]+/blueprint/` is cleaner.
2. `useAssessFlow.ts:135-159` (midnight hook) is correct on these points:
   - Timer cleanup: the timer and both listeners are removed on unsubscribe.
   - SSR snapshot: the server snapshot is `""` and the client snapshot is a stable string.
   - Hydration: `hydrated` and `dateKey` both read the server snapshot during hydration and flip together, so the confirmed step is not wrongly persisted back to `schedule`.
   - DST: `msUntilNextLocalMidnight` builds the next local midnight with `new Date(y, m, d + 1)`, so it handles DST.
   - Three small issues:
     - `wake` runs on every visibility change, including hiding the tab. This is harmless because the snapshot is unchanged, but it re-arms the timer needlessly.
     - A confirmed booking silently reverts to `schedule` at midnight with no announcement. Consider a live-region message, or log it as a known limitation.
     - `generateSlots()` runs in a `useMemo` keyed on `dateKey` but reads the real clock. This is consistent with the snapshot, but passing a clock derived from the snapshot would be more explicit.
3. `tests/unit/scheduler-midnight.test.ts` has no DST-transition case (for example a 23-hour or 25-hour day). It is timezone-dependent, so it would need the TZ pinned or a skip. The hook's cleanup is covered only indirectly by e2e.
4. `e2e/blueprint-objectives.spec.ts` runs in both the root and subpath projects (fine), but the interaction counter only counts calls made through the helper. Nothing stops a future edit from adding uncounted actions. A comment or lint note would help.
5. The comment in `e2e/blueprint-assess-midnight.spec.ts:55` ("now 00:00:05 on Thu") is correct but confusing next to the Wed-night `BEFORE` constant.

## Checked and fine

- Ten objective tests exist at 1280 and 360 widths. At 360 the rail costs one extra tap (Contents), which the counter includes. No objective exceeds 3 interactions. Objectives 1, 2, 4, 6, 7, 9 and 10 assert real outcomes.
- Unit test for `localDateKey` and `msUntilNextLocalMidnight` is sound. The two functions are pure and use local getters.
- No `package.json` or lockfile changes, so no new dependencies. No cross-concept imports were found. The new e2e files import only from `src/content` and `src/core`.
- Docs agree with the code: SPEC §6a (scheduler) and §11 (Lighthouse) match the implementation.
- No scope creep beyond the midnight refresh, which the plan lists as in scope.
- Responsive and accessibility sweeps cover 11 routes at 3 widths. They check horizontal overflow and axe serious/critical violations.
