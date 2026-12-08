# Handoff notes

Update before stopping mid-slice. Keep it short and current; replace, don't append forever.

## Current state
- Slices 1, 2 and 3 are done and committed. Slice 2 review was skipped at the user's request.
- Slice 4 (core engines: `src/core/roi`, `assessment`, `scheduler`, `result.ts`; assessment content in `src/content/assessment`) is approved and committed (2026-12-08). Review: `docs/reviews/review-slice-4.md` (no blocking items; the should-fix and nits were fixed, except one should-fix judged a false finding). SPEC §6a holds the approved clarifications.
- Previews: `.github/workflows/bmtech-website-preview.yml` deploys pushes to `feature/bmtech-website` and `preview/**` to Cloudflare Pages project `bmtech` (domain `bmtech-ce1.pages.dev`), then runs the smoke tests against it. Public, unlisted, `noindex`. Never deploys production.
- Slice 3 review: `docs/reviews/review-slice-3.md` (NITs left open).
- Stack pins: ESLint 9 and TypeScript ~6.0. `npm audit`: dev-only moderate issues (`@lhci/cli` chain).

## Next step
After Slice 4 approval: Slice 5 (simulation, store, badge), then Slice 6 (flow harness).

## Open items
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting: see Current state. Cloudflare Access was dropped (needs a payment card). Secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are set by the user; production is not deployed.
- GitHub warns that `actions/checkout@v4` and `setup-node@v4` target deprecated Node 20; bumping them in both workflows needs approval.
- Review findings applied (user-approved set): network-guard unit test, service workers blocked, boundary test now runs in a temp dir, CI concurrency/timeout, duplicate CI build dropped, README drafted. Still open: pin `@playwright/mcp`, vitest ESM warning, and re-verify the import-boundary rule once concept files exist (Slice 7).
