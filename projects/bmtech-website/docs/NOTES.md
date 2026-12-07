# Handoff notes

Update before stopping mid-slice. Keep it short and current; replace, don't append forever.

## Current state
- Slice 1 is built, review fixes applied, and awaiting the user's approval to commit. Not committed, not ticked in TASKS.md.
- Gates run by the main agent: format:check, lint, typecheck, test (13), e2e (22, root and `/preview/e2e`), build and lhci all pass. lhci needs `CHROME_PATH` pointing at Playwright's Chromium on this workstation.
- Review: `docs/reviews/review-slice-1.md` (2 BLOCKING, 9 SHOULD FIX, 8 NIT), written before the fixes below.
- After fixes, all gates re-run by the main agent pass: format:check, lint, typecheck, test (22), e2e (22), build, lhci.
- Stack pins: ESLint 9 and TypeScript ~6.0 (eslint-config-next and typescript-eslint do not support newer majors yet). Revisit when they do.
- `npm audit`: 4 moderate, all dev-only (`@lhci/cli` chain); 0 with `--omit=dev`. Accepted for now.
- `next dev` appended two generated Next.js blocks to CLAUDE.md; the user chose to keep them.

## Next step
Get the user's approval of Slice 1 (nothing committed yet), then Slice 2 (needs the Cloudflare setup below) or Slice 3.

## Open items
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting is Cloudflare Pages by direct upload. Before Slice 2 the user needs a Cloudflare account, a Pages project, an API token and account id stored as GitHub secrets, and an Access policy for previews. Free-plan terms and Access limits are unverified.
- Review findings applied (user-approved set): network-guard unit test, service workers blocked, boundary test now runs in a temp dir, CI concurrency/timeout, duplicate CI build dropped, README drafted. Still open: pin `@playwright/mcp`, vitest ESM warning, and re-verify the import-boundary rule once concept files exist (Slice 7).
