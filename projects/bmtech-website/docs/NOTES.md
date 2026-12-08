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

## Next step
Slice 6 (flow harness); Slice 7 (Blueprint shell) also depends on 5. Ask again about Testing Library and jsdom in Slice 7.

## Open items
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting: see Current state. Cloudflare Access was dropped (needs a payment card). Secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set by the user; production is not deployed.
- GitHub warns that `actions/checkout@v4` and `setup-node@v4` target deprecated Node 20; bumping them in both workflows needs approval.
- Still open from earlier reviews: pin `@playwright/mcp`, vitest ESM warning, and re-verify the import-boundary rule once concept files exist (Slice 7).
