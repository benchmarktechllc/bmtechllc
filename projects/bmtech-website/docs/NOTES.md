# Handoff notes

Update before stopping mid-slice. Keep it short and current; replace, don't append forever.

## Current state
- Slices 1 to 5 are done and committed. Slice 2 review was skipped at the user's request.
- Slice 5 (simulation, store, badge) is approved and committed (2026-12-08). Files: `src/core/hash.ts`, `src/core/simulation/`, `src/core/store/`, `src/ui/SimulatedBadge.tsx`; `src/core/scheduler` imports `hash.ts`. Results: typecheck, lint, format, 210 unit tests and 22 e2e pass. SPEC §6a defines Simulated run, Store and Simulated badge.
- Slice 5 review: `docs/reviews/review-slice-5.md`. No blocking items; all 6 should-fix items were fixed (server snapshot/status, per-key `clearAll`, `dispose`, stability tests, golden values; S2 kept the approved memory-mode behavior). The 8 NITs are open (error classification, frozen defaults, name validation, cross-tab `storage` events, badge label override, `|` separator ambiguity).
- Store usage for Slice 6: use `useSyncExternalStore(subscribe, get, getServerSnapshot)`, and have "clear my data" call `clearAll`.
- Approved Slice 5 decisions: simulation output is steps, durations and runId only; corrupt or old-version data stays in memory mode until `clearAll`; generic `createStore<T>` per slice, schemas arrive in Slice 6; no Testing Library or jsdom yet (ask again in Slice 7).
- Previews: `.github/workflows/bmtech-website-preview.yml` deploys pushes to `feature/bmtech-website` and `preview/**` to Cloudflare Pages project `bmtech` (domain `bmtech-ce1.pages.dev`), then runs the smoke tests against it. Public, unlisted, `noindex`. Never deploys production.
- Slice 3 review: `docs/reviews/review-slice-3.md` (NITs left open). Slice 4 review: `docs/reviews/review-slice-4.md`.
- Stack pins: ESLint 9 and TypeScript ~6.0. `npm audit`: dev-only moderate issues (`@lhci/cli` chain).

## Slice 6 (approved 2026-12-08, not committed)
- Dev-only harness at `/dev/harness/`: `src/app/dev/harness/page.harness.tsx` plus `_harness/FlowHarness.tsx`. It is included only when `next dev` runs or `BMTECH_HARNESS=1` (conditional `pageExtensions` in `next.config.ts`). The e2e sub-path build sets it; the root build and `npm run build` never do.
- Flow logic: `src/core/flow/index.ts` (types, validators, `validateIntake`, `restoreSlot`) and `stores.ts` (`createFlowStores`, keys `bmtech:blueprint:harness-*`, so `clearAll` covers them). SPEC §6a has new Intake, Flow state and harness entries; DECISIONS Architecture records the mechanism.
- Results: typecheck, lint (0 warnings) and format clean; 240 unit tests; e2e 36 passed, 14 skipped by design.
- Review: `docs/reviews/review-slice-6.md`. 0 BLOCKING; SHOULD FIX 1-5 and the lint NIT fixed with tests; NIT 2 documented in DECISIONS. NITs 3-7 open (post-build `out/dev` assertion, ROI `aria-live`, slot grouping, spec comment wording).
- Also fixed a Slice 5 bug: `defaultStorage()` in `src/core/store/index.ts` now reports `unavailable` (with notice) when reading `window.localStorage` throws.
- Harness focus handling (heading focus plus live-region step announcement) is the pattern concept pages should follow.

## Next step
Commit Slice 6 when the user asks. Then Slice 7 (Blueprint shell); ask again about Testing Library and jsdom in Slice 7.

## Open items
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting: see Current state. Cloudflare Access was dropped (needs a payment card). Secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set by the user; production is not deployed.
- GitHub warns that `actions/checkout@v4` and `setup-node@v4` target deprecated Node 20; bumping them in both workflows needs approval.
- Still open from earlier reviews: pin `@playwright/mcp`, vitest ESM warning, and re-verify the import-boundary rule once concept files exist (Slice 7).
