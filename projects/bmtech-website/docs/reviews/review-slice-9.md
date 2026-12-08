Checks run: typecheck clean, lint clean, vitest 304/304 pass (21 files). I did not re-run `npm run e2e` or `npm run lhci`. I read every new and changed source file and the two new e2e specs. No screenshots (responsiveness judged from the 360/1280 overflow and axe tests only; 768 is not exercised).

Acceptance (docs/TASKS.md Slice 9): labels on every case study, credential and article (IllustrativeLabel, `data-illustrative`, unit test over content flags, e2e counts of 7 on Work and 6 on Insights); no client names, logos or images (content says "fictional", e2e asserts no `main img`); journey 2 covered end to end (run demo, related case study, credibility); search and tag filter work from the keyboard with a no-results state and Clear; article pages pre-rendered with `dynamicParams=false` and a 404 test; journey 5 covered; nav `available: true` for Method, Work, Insights. Security: no `dangerouslySetInnerHTML`, no fetch or beacon calls, no new deps, query is substring-matched only (no regex), echoed through React text plus `displayQuery`, tag ids validated against known ids. Boundaries: lint passes, the concept imports only from core, content and ui.

## BLOCKING

None.

## SHOULD FIX

1. src/concepts/blueprint/insights/InsightsExplorer.tsx:145-148 (with 151-160): typed characters can be lost. Once the 300 ms timer fires, `router.replace` is asynchronous. If the user types another character before the new `?q=` reaches `useSearchParams`, the render sees `url.query ("a") !== seenUrlQuery`, and `normalizeQuery(text) ("ab") !== url.query`. It then calls `setText("a")` and discards the "b". The local-state-wins intent holds only when the URL is already in sync. Fix: track the last value this component wrote to the URL (a ref set in the timer) and skip the resync when `url.query` equals it. Resync only on a value this component did not write (Back, deep link). The e2e "type pilot" test does not exercise this, because Playwright types faster than 300 ms and waits for the URL afterwards.
2. src/concepts/blueprint/insights/InsightsExplorer.tsx:110-112: the count line is `aria-live="polite"` and changes on every keystroke, because `shown` follows `text` immediately. A screen reader hears "N articles shown" for each character. Consider announcing from the debounced value, or `aria-atomic` plus a short debounce. The live region is otherwise correct (it exists in both the fallback and the live view, and the 0 case is announced).
3. src/concepts/blueprint/insights/InsightsExplorer.tsx:155 and 163: filter changes mix `replace` (query) and `push` (tag, reset). Back after typing a query and then picking a tag returns to the tag-less URL, which is fine. But text typed after the last push is replaced into that same entry, so Back never undoes a search. This is acceptable, but SPEC should state it. Check that docs/SPEC.md §5 or §6b describe it, since TASKS asks for docs to stay in sync. SPEC and TASKS are not in the diff: Slice 9 is still "not started" in docs/TASKS.md:73. Update before the slice is closed.

## NIT

1. src/concepts/blueprint/insights/InsightsExplorer.tsx:194: the Suspense fallback renders disabled controls, which fixes the Slice 8 layout shift. A deep link such as `?tag=governance` still shows all 6 articles until hydration (same known flash as the catalog). Document it in SPEC as for the catalog.
2. src/concepts/blueprint/insights/InsightsExplorer.tsx:167-172: Reset with pending, unflushed text and a clean URL only clears local state. That is correct, because the effect timer is cancelled. No bug, noted as checked.
3. src/concepts/blueprint/insights/InsightsExplorer.tsx:117-123 vs 101-108: in the no-results state the page has "Reset filters" and "Clear search and show all articles", which differ by name (Slice 8 lesson applied). Clear also focuses search, but Reset does not. Fine.
4. src/concepts/blueprint/work/CaseStudyDetail.tsx:65: the link `/blueprint/work/#credibility` is relative to the root. It works under a sub-path (Next adds the basePath, and e2e covers the preview run). On arrival, focus does not move to the section. Native anchor scrolling is fine here.
5. src/concepts/blueprint/work/WorkPage.tsx:10-12: `authorityArticles` hardcodes tag ids "engineering" and "governance". If a tag id is renamed, the list silently empties. A content test that the list is non-empty would guard this.
6. src/concepts/blueprint/work/WorkPage.tsx:25-55: the heading order is h1, h2 (case studies), h3 (cards), h2 (Credibility), h3, h3. This is valid. The "Technical authority" h3 and the "Further reading" paragraph (68) is a bold `<p>`, not a heading. Make it an h3/h4 for screen reader navigation.
7. src/concepts/blueprint/method/MethodPage.tsx:5 and e2e/blueprint-work.spec.ts:296-300: the "5 steps in order" test locates the list by text filter plus `.last()`, which is brittle if the nav or page gains another list containing "Discover" and "Scale". Prefer a role/label on the `<ol>` (for example `aria-label="Method steps"`).
8. e2e/blueprint-insights.spec.ts:50-56: the Tab and ArrowDown flow is good keyboard coverage. Line 58 uses `.first()` on the Reset button, which is unneeded now there is only one.
9. e2e/blueprint-insights.spec.ts:108-111: the XSS check asserts on `page.content()` containing `<img src=x`. This passes only because the browser re-serialises attributes. It is a weak signal. The `main img` count of 0 is the real assertion, so keep it.
10. src/concepts/blueprint/home/BlueprintHome.tsx:29: the comment now reads "Slice 10", correct. `prefetch` on Method, Work and Insights links is not present anywhere, so the TASKS criterion about removing it is satisfied (only the Assess link keeps it).
11. lighthouserc.json: adds five URLs. Not run by me, so thresholds on the new pages are unverified.

## Resolution
- SHOULD FIX 1: Fixed. `Live` tracks the last written query in state and uses `resolveTextOnUrlChange` (core/insights); unit tests added in tests/unit/insights.test.ts.
- SHOULD FIX 2: Fixed. The live-region count is computed from the URL (debounced) query.
- SHOULD FIX 3: Fixed. SPEC section 6a states the replace/push history behaviour.
- NIT 1: Already documented in SPEC (deep-linked tag flash until hydration).
- NIT 2, 3, 10, 11: No change needed (noted as checked; lhci not run here).
- NIT 4: Declined; native anchor scrolling is acceptable.
- NIT 5: Fixed. `authorityArticles` in core/work validates tag ids and throws; test added.
- NIT 6: Fixed. "Further reading" is now an h3.
- NIT 7: Fixed. `<ol aria-label="Method steps">` and the e2e uses the list role by name.
- NIT 8: Fixed. `.first()` removed.
- NIT 9: Fixed. Added assertions for no injected img/onerror element and no dialog.

## Fix status
Fixed; awaiting re-review.
