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

## Next step
Slice 11 (Blueprint quality gate; include 768px checks and the slot refresh).

## Open items
- Planned after Slice 15: restyle both concepts from a reference website (user finds the UI generic). Reference not chosen yet; ask then.
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting: see Current state. Cloudflare Access was dropped (needs a payment card). Secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set by the user; production is not deployed.
- GitHub warns that `actions/checkout@v4` and `setup-node@v4` target deprecated Node 20; bumping them in both workflows needs approval.
- Still open from earlier reviews: pin `@playwright/mcp`, vitest ESM warning, (the import-boundary rule is now checked against real Blueprint files).
