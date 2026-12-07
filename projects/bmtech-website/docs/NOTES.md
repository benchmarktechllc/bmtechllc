# Handoff notes

Update before stopping mid-slice. Keep it short and current; replace, don't append forever.

## Current state
- Slice 1 and the Cloudflare hosting decision are committed. Slice 2 not started (needs the Cloudflare setup below).
- Slice 3 (core content and schemas) is approved, committed and ticked in TASKS.md.
- Slice 3 gates run by the main agent: typecheck, lint, format:check, test (55) and e2e (22) pass (re-run after the fixes: typecheck, lint, format, test). build and lhci not re-run (no route changes).
- Review: `docs/reviews/review-slice-3.md` (0 BLOCKING, 3 SHOULD FIX, 4 NIT). All 3 SHOULD FIX applied at the user's request; NITs left open.
- Design: types and hand-written validators in `src/core/content/` (no zod); content in `src/content/<type>/index.ts`; `Band` type lives in core/content/schema.ts for Slice 4 to import. SPEC §6a now lists 3 credentials (user-approved).
- Stack pins: ESLint 9 and TypeScript ~6.0. `npm audit`: dev-only moderate issues (`@lhci/cli` chain).

## Next step
Slice 4 or 5 (both only need earlier slices) or Slice 2 once Cloudflare is set up.

## Open items
- README.md was drafted by Claude at the user's request; the user may edit it.
- Skill inspection and approval (`frontend-design`, `webapp-testing`) is pending.
- Hosting is Cloudflare Pages by direct upload. Before Slice 2 the user needs a Cloudflare account, a Pages project, an API token and account id stored as GitHub secrets, Access was dropped (it needs a payment card): previews are public and unlisted. Domain is `bmtech-ce1.pages.dev`; the Pages project name is still to be confirmed.
- Review findings applied (user-approved set): network-guard unit test, service workers blocked, boundary test now runs in a temp dir, CI concurrency/timeout, duplicate CI build dropped, README drafted. Still open: pin `@playwright/mcp`, vitest ESM warning, and re-verify the import-boundary rule once concept files exist (Slice 7).
