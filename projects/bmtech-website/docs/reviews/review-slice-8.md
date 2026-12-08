Checks run: typecheck clean, lint clean, vitest 274/274 pass, `npm run e2e` 118 passed / 14 skipped (root and /preview/e2e); code read in full; no screenshots taken (responsiveness judged from e2e 360/1280 overflow and axe tests only, 768 not exercised).

Acceptance: list, filter, detail, no-results, pre-rendered details (`dynamicParams=false`, 404 tested), deterministic badged run, journeys 1 and 2 are all met and evidenced. Security: no `dangerouslySetInnerHTML`, query values are validated against known ids and never rendered, no new deps, no network calls. Boundaries: lint passes, no cross-concept imports.

## BLOCKING

None.

## SHOULD FIX

1. src/concepts/blueprint/catalog/CatalogFilters.tsx:105 Suspense fallback is `AgentList` only, with no filter bar or count. In the static export the prerendered HTML has no controls, so on hydration the controls appear above the list and push everything down (layout shift). A deep link such as `?function=sales` also briefly shows all 12 agents before it filters. Make the fallback the same layout (disabled or default controls plus count and list), or accept and document the flash.
2. src/concepts/blueprint/catalog/CatalogFilters.tsx:83-89 and NoResults.tsx:15-21: in the no-results state there are two "Reset filters" buttons with the same accessible name (e2e uses `.first()` to work around it). Give the no-results one a distinct label (for example "Clear filters and show all agents") or drop one.
3. src/concepts/blueprint/catalog/CatalogFilters.tsx:35-38: Reset with no active filter still pushes a history entry (same URL). Skip the push when nothing is set.

## NIT

1. src/concepts/blueprint/nav.ts:12: Overview is `available: false`, but `/blueprint` exists. This turns off its prefetch, which is a regression from the intent of the flag. Set it to true.
2. src/concepts/blueprint/catalog/AgentRunDemo.tsx:80-83: a click on a running demo restarts it silently (the button still says "Run simulated demo" and stays enabled). The live text "Simulated run started." does not change, so the restart is not re-announced. Consider disabling the button while running.
3. src/concepts/blueprint/catalog/AgentRunDemo.tsx:25-28: `matchMedia` is read only at click time. A change mid-run is ignored (acceptable). Timers are cleaned on unmount and nothing starts in an effect, so StrictMode is safe. Confirmed no leak.
4. src/concepts/blueprint/catalog/AgentDetail.tsx:16: `{fn?.name}` renders an empty crumb if the function id is unknown. Content tests probably cover this, so it cannot happen in practice.
5. src/concepts/blueprint/catalog/AgentDetail.tsx:22 and IndustryDetail.tsx:19: the "Illustrative example" line says "not a live product". The agents are sample content, not credentials or case studies. Fine, but check the wording against SPEC §8 when docs are updated.
6. e2e/blueprint-catalog.spec.ts:171-175: the keyboard test calls `.focus()` on the agent link instead of tabbing to it, so it does not prove the link is reachable by Tab. The same test passes "keyboard only" without ever leaving the controls.
7. e2e/blueprint-catalog.spec.ts:57-61: the test navigates with `page.goto(AGENT)` mid-journey instead of using the link on the page. This is harmless but weakens the "journey" claim.
8. Known deviation noted: `router.push` for filter changes (CatalogFilters.tsx:33) is accepted, because a test requires one history entry per change.

## Fix status
SHOULD FIX 1-3 and NIT 1 fixed after review (fallback renders the disabled filter bar and count; no-results button reads "Clear filters and show all agents"; Reset pushes nothing when no filter is set; Overview `available: true`). Remaining flash: a deep-linked filter shows the full list until hydration (documented in SPEC). NITs 2-8 open.
