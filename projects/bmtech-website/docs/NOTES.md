# Handoff notes

Update before stopping mid-slice. Keep it short and current; replace, don't append forever.

## Current state
- Slices 1 to 8 are done and committed (Slice 8: 56dd76e). Slice 9 is done and committed. Slice 2 review was skipped at the user's request.
- Slice 5 (simulation, store, badge) is approved and committed (2026-12-08). Files: `src/core/hash.ts`, `src/core/simulation/`, `src/core/store/`, `src/ui/SimulatedBadge.tsx`; `src/core/scheduler` imports `hash.ts`. Results: typecheck, lint, format, 210 unit tests and 22 e2e pass. SPEC §6a defines Simulated run, Store and Simulated badge.
- Slice 5 review: `docs/reviews/review-slice-5.md`. No blocking items; all 6 should-fix items were fixed (server snapshot/status, per-key `clearAll`, `dispose`, stability tests, golden values; S2 kept the approved memory-mode behavior). The 8 NITs are open (error classification, frozen defaults, name validation, cross-tab `storage` events, badge label override, `|` separator ambiguity).
- Store usage for Slice 6: use `useSyncExternalStore(subscribe, get, getServerSnapshot)`, and have "clear my data" call `clearAll`.
- Approved Slice 5 decisions: simulation output is steps, durations and runId only; corrupt or old-version data stays in memory mode until `clearAll`; generic `createStore<T>` per slice, schemas arrive in Slice 6; no Testing Library or jsdom yet (ask again in Slice 7).
- Previews: `.github/workflows/bmtech-website-preview.yml` deploys pushes to `feature/bmtech-website` and `preview/**` to Cloudflare Pages project `bmtech` (domain `bmtech-ce1.pages.dev`), then runs the smoke tests against it. Public, unlisted, `noindex`. Never deploys production.
- Slice 3 review: `docs/reviews/review-slice-3.md` (NITs left open). Slice 4 review: `docs/reviews/review-slice-4.md`.
- Stack pins: ESLint 9 and TypeScript ~6.0. `npm audit`: dev-only moderate issues (`@lhci/cli` chain).

## Slice 6 (committed)
- Dev-only harness at `/dev/harness/` (conditional `pageExtensions`, see DECISIONS Architecture). Flow logic in `src/core/flow/`. Review: `docs/reviews/review-slice-6.md` (NITs 3-7 open). Harness focus handling (heading focus plus live-region announcement) is the pattern concept pages follow.

## Slice 7 (committed 2026-12-08)
- Blueprint shell, systems map, tokens, self-hosted fonts and 404 under `src/concepts/blueprint/` and `src/app/blueprint/`. Docs: SPEC §6a (shell, map, tokens) and §6b (404), DECISIONS Architecture.
- New dependency (approved): `@radix-ui/react-dialog`. Fonts: OFL woff2 files with licenses in `src/concepts/blueprint/fonts/`. Testing Library and Motion still deferred.
- 404 mechanism: `/blueprint/page-not-found/` is copied to `out/blueprint/404.html` by `scripts/concept-404.mjs`. Control Room needs the same step in Slice 12. Cloudflare Pages serving the nearest `404.html` is verified on the preview (2026-12-08).
- Every rail item and home call to action except Overview leads to the Blueprint 404 until Slices 9 and 10 land, so a demo of this slice is not broken. Remove `prefetch={false}` (commented in `RailNav.tsx` and `BlueprintHome.tsx`) as each page lands.
- Preview run 47999351443 failed only on `harness-absent.spec.ts` (a Slice 6 test hitting the local sub-path server); fixed by skipping that positive control when `PREVIEW_URL` is set.
- Results: typecheck, lint and format clean; 251 unit tests; e2e 66 passed, 14 skipped by design. Not run: `npm run lhci` (a 404 URL was added to `lighthouserc.json`) and a visual check over the SSH tunnel.
- Review: `docs/reviews/review-slice-7.md`. BLOCKING (docs) and SHOULD FIX 1-5 fixed. Open NITs: `--bp-rule` border contrast 1.52:1 on unselected tabs, triple "Contents" naming, page-not-found source route reachable with 200 (documented). Plex files are Latin-1 splits and Source Serif is full-glyph (about 80 KB each); no subsetting tool installed.

## Slice 8 (committed 2026-12-08)
- Catalog, agent detail, industry detail and run demo: `src/core/catalog/`, `stepStatusAt` in `src/core/simulation/`, `src/concepts/blueprint/catalog/`, `src/app/blueprint/catalog/`. Docs: SPEC §6a (catalog, run demo), §6b, DECISIONS Architecture (approved: URL filters, shared core module, route shape).
- Deviation from the approved plan: filter changes and Reset use `router.push`, not `replace`, because the Back test needs one history entry per change. Documented in DECISIONS.
- `BlueprintNavItem.available` is true only for Catalog; unbuilt rail items stay links to the Blueprint 404 (by design). Set `available: true` and remove `prefetch={false}` (home CTAs) as Slices 9 and 10 land. Overview is `available: true`.
- Results: typecheck, lint and format clean; 274 unit tests; e2e 118 passed, 14 skipped by design. Not run: `npm run lhci` (catalog, agent and industry URLs added to `lighthouserc.json`) and 768px screenshots.
- Review: `docs/reviews/review-slice-8.md`. No BLOCKING. SHOULD FIX 1-3 fixed (fallback now renders the disabled filter bar and count; distinct no-results button label; no-op Reset pushes nothing). NIT 1 (Overview `available`) fixed; the other 7 NITs are open.

## Slice 9 (committed 2026-12-08)
- Method, work (with `#credibility`), case study detail, insights and article detail under `src/app/blueprint/` and `src/concepts/blueprint/`; `src/core/insights`, `src/core/work`, `src/ui/IllustrativeLabel.tsx`. Nav `available: true` for Method, Work, Insights; only Assess keeps `prefetch={false}`. Docs: SPEC section 6a, DECISIONS.
- Results: typecheck, lint, format clean; 304 unit tests; 304 unit tests at first run, 308 after review fixes; e2e 186 passed, 14 skipped by design. Not run: `npm run lhci` (5 URLs added), visual check over the tunnel. One e2e assertion (invalid `?q=` XSS check) was corrected: it now forbids unescaped `<img src=x`, since the search box legitimately echoes the escaped query.
- Review: `docs/reviews/review-slice-9.md`. No BLOCKING. All SHOULD FIX items and NITs fixed except NIT 4 (focus on `#credibility`, declined as new scope).

## Slice 10 (committed 2026-12-08)
- Blueprint assess at `/blueprint/assess/`: ROI, intake, assessment, result, schedule, confirmed in `src/concepts/blueprint/assess/` (Blueprint-local `useAssessFlow`; step lives in the store, not the URL). `dimensionLabels` added to `src/content/assessment`. Docs: SPEC section 6a "Blueprint assess", DECISIONS Architecture. Back/Edit navigation was added (approved).
- Results: typecheck, lint, format clean; 321 unit tests; e2e 344 passed, 14 skipped by design. Not run: `npm run lhci` (`/blueprint/assess/index.html` added), visual check over the tunnel, 768px screenshots.
- Deviation (user approved, HEAD requests verified by restoring the per-item flag and rerunning journey 4): `prefetch={false}` is unconditional on all rail links and the brand link (`shell/RailNav.tsx`, `shell/BlueprintShell.tsx`); recorded in DECISIONS.
- Review: `docs/reviews/review-slice-10.md` (parts 1, 2, final). No BLOCKING. Final SHOULD FIX: the prefetch deviation (now documented), slots memoised on `hydrated` only (stale after midnight, defer to Slice 11).
- Test fix: `e2e/blueprint-assess.spec.ts` expected 436 hours for 7 people; the SPEC formula gives 874, so the test was corrected. `blueprint-assess-schedule.spec.ts` had a `Set` serialization bug, now fixed.

## Slice 11 (done, uncommitted, awaiting approval)
- Added `e2e/blueprint-objectives.spec.ts` (10 objectives at 1280 and 360, at most 3 interactions), `e2e/blueprint-quality.spec.ts` (11 routes at 360/768/1280: one h1, no overflow, axe, screenshots to gitignored `e2e-screenshots/`), `e2e/blueprint-assess-midnight.spec.ts`, `tests/unit/security.test.ts`, `tests/unit/scheduler-midnight.test.ts`.
- Slot refresh: `localDateKey` and `msUntilNextLocalMidnight` in `src/core/scheduler`; Blueprint-local `useLocalDateKey()` in `useAssessFlow.ts` (midnight timer, `visibilitychange`, `focus`). A confirmed booking drops to schedule if its slot vanishes (SPEC 6a). For Slice 14: copy the hook or move it to `src/ui`.
- `lighthouserc.json`: mobile emulation explicit, 3 runs, assertMatrix (Blueprint >= 0.9 perf, >= 0.95 a11y as errors; `/` and Control Room stay loose until Slice 15), now 30 Blueprint URLs.
- Review: `docs/reviews/review-slice-11.md`. BLOCKING and SHOULD FIX 1, 3-6 fixed. Open NITs.
- Results: typecheck, lint, format:check clean; 328 unit tests; changed e2e specs 56 passed. Full e2e before the review fixes: 423 passed, 47 skipped. Lighthouse before the URL list grew to 30: Blueprint routes 0.96-1.00 performance, 1.00 accessibility (13 URLs).

## Slice 12 (done, uncommitted, awaiting approval)
- Control Room shell, dark `--cr-*` tokens, Geist fonts, Cmd/Ctrl+K palette (Radix Dialog, no cmdk), fleet dashboard (Pause/Resume, paused under reduced motion), agents catalog (Function and Industry filters), 12 detail pages with run console, Control Room 404 (`concept-404.mjs` now handles both concepts). Docs: SPEC 6a/6b, DECISIONS "Slice 12 decisions".
- Palette Navigate commands are labelled "Go to <label>" (avoids a text clash with the "Agents" group heading). Missions, protocol, intel and deploy lead to the CR 404 until Slices 13 and 14; keep `prefetch={false}`.
- Geist licence: files carry "Copyright 2024 The Geist Project Authors" only; OFL text was committed but not verified upstream. Confirm before launch.
- Fixed a wrong test line in `control-room-fleet.test.ts` (`Math.floor` on `totalMs / 100`).
- Results: typecheck, lint, format:check clean; 377 unit tests pass; new e2e specs 56 of 56 pass (root project). Not run: full e2e, lhci (CR URLs added), `/review` (deferred), visual check over the tunnel.

## Slice 13 (done, uncommitted, awaiting approval)
- Control Room missions (+ `missions/[slug]`), protocol (WAI-ARIA tabs pipeline), intel (search/tag filter, `#credibility`, article pages) under `src/concepts/control-room/{missions,protocol,intel}` and `src/app/control-room/`. AgentDetail has "Related missions". Nav: only Deploy is unavailable. Docs: SPEC 6a, DECISIONS "Slice 13 decisions" (credibility on Intel; `displayQuery` not used, query echoed as escaped plain text; authority titles in `#credibility` are not links).
- Results: typecheck, lint, format:check clean; 401 unit tests; new/changed e2e specs (missions, protocol, intel, shell) 140 passed (root + subpath). Not run: full e2e, lhci (5 CR URLs added), `/review` (deferred), visual check over the tunnel.

## Slice 14 (done, uncommitted, awaiting approval)
- Control Room deploy at `/control-room/deploy/` (`src/concepts/control-room/deploy/`, `src/app/control-room/deploy/`). Approved: flow hook moved to `src/ui/flow/useRevenueFlow.ts` (Blueprint `useAssessFlow` is a thin wrapper exporting `STEP_TITLES`), formatters moved to `src/core/format/` (Blueprint `assess/format.ts` is a one-line re-export kept for old test imports). Control Room titles: Impact, Brief, Readiness scan, Readiness report, Deployment window, Deployment queued. Deploy is in nav and palette; "Request deployment" link on the home. Docs: SPEC 6a, DECISIONS (supersedes the Slice 10 hook note).
- Results: typecheck, lint, format:check clean; 404 unit tests; e2e for control-room-deploy*, control-room-shell, blueprint-assess*: 390 passed, 0 failed. Not run: full e2e, lhci (deploy URL added), `/review` (deferred), visual check over the tunnel.
- Cleanup: stale comment on line 35 of `e2e/control-room-deploy-schedule.spec.ts` names the old format path.

## Slice 15 (committed 2026-12-08)
- New: `e2e/control-room-objectives.spec.ts` (10 objectives, 1280 and 360), `e2e/control-room-quality.spec.ts` (10 routes plus `/`, 3 widths), `e2e/concepts-distinct.spec.ts` (ratios 95.9-98.9%), `e2e/chooser.spec.ts`, `tests/unit/chooser-boundary.test.ts`. Chooser: `src/app/page.tsx` and `src/app/chooser.css`; ESLint zone for `page.tsx`; `lighthouserc.json` raised for `/` and Control Room. Docs: SPEC 5 and 11, DECISIONS "Slice 15 decisions", TASKS open issues.
- The chooser token test checks markup, not stylesheets (shared Tailwind sheet; see DECISIONS).
- Results: typecheck, lint, format:check clean; 409 unit tests; 5 new/changed e2e specs 70 passed (root). Not run: full e2e, lhci, `/review`, side-by-side look over the tunnel (needs the user).

## Blueprint restyle (done, uncommitted, awaiting approval)
- Blueprint restyled per DECISIONS "Blueprint restyle": tokens, fonts (Bitter, Inter, Plex Mono), shell, home, inner-page sweep. Control Room restyle is still to do.
- Lean checks passed: typecheck, lint, format:check, 409 unit tests, 83 e2e on the root project (objectives, quality, shell, concepts-distinct, smoke). Not run: full e2e, lhci, visual check over the tunnel.

## Next step
Restyle Control Room (reference to confirm with the user), then the deferred final pass.

## Open items
- DEFERRED by the user (2026-12-08) to the very end, after the restyle: full `npm run e2e`, `npm run lhci` on all 30 Blueprint URLs (then add an Evidence section to review-slice-11.md, SHOULD FIX 2), a fresh `/review` of Slice 11 fixes, and per-slice reviews from Slice 12 on (including Slices 12 and 13).
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting: see Current state. Cloudflare Access was dropped (needs a payment card). Secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set by the user; production is not deployed.
- GitHub warns that `actions/checkout@v4` and `setup-node@v4` target deprecated Node 20; bumping them in both workflows needs approval.
- Still open from earlier reviews: pin `@playwright/mcp`, vitest ESM warning, (the import-boundary rule is now checked against real Blueprint files).
