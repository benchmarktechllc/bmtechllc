# Review: Slice 1 (skeleton that runs locally)

Scope: all untracked files in `projects/bmtech-website` plus `.github/workflows/bmtech-website-ci.yml`. No baseline diff exists. Not run by me (ports and `out/` in use by another agent): `npm run e2e`, `npm run build`, `npm run lhci`.

Commands I ran: `npm run lint` (clean), `npm run typecheck` (clean), `npm test` (2 files, 13 tests passed), `npm run format:check` (clean; note `docs` is in `.prettierignore`), `npm audit` (4 moderate), `npm audit --omit=dev` (0 vulnerabilities).

## BLOCKING

1. `README.md:1` is a 0-byte file. The acceptance criterion "README documents commands" is unmet. Fix: document the commands from CLAUDE.md (dev, build, test, e2e, lint, typecheck, format, lhci, `BASE_PATH`) and the SSH-tunnel note.
2. `/home/developer/bmtechllc/git-repo/bmtechllc/.github/workflows/bmtech-website-ci.yml:1` is a new workflow, and CLAUDE.md "Never" requires approval for CI or `.github/` changes. Slice 1 acceptance calls for it, but the user has not approved this file. Fix: show the workflow to the user and get explicit approval before it is committed. It does not touch `deploy-pages.yml` (checked).

## SHOULD FIX

1. `e2e/fixtures.ts:15-28`: nothing proves the guard fails on a cross-origin request. Tests only show it stays quiet. Fix: add a negative test (for example a page that fetches `http://example.invalid/`, expecting `blocked` to be non-empty), or export the guard logic as a pure function and unit-test it.
2. `e2e/fixtures.ts:15`: `context.route` does not intercept WebSockets, EventSource or service-worker traffic. Fix: set `serviceWorkers: "block"` in `playwright.config.ts` `use`, and add a `page.on("websocket")` check that fails the test.
3. `tests/unit/boundary-rule.test.ts:56-71`: the test writes fixture files into the real `src/` tree. A concurrent `npm run lint` or `tsc` could see them, and an aborted run leaves `__qe_boundary_*` files behind. The rule does fire (4 reject cases pass). Fix: put the fixtures under a temp dir with a `cwd`-scoped config, or add `src/**/__qe_boundary_*` to the ignores and a cleanup step in `package.json`.
4. `eslint.config.mjs:19-43` and `src/concepts/*`: both concept directories are empty, so the rule has no real file to guard yet. The `target` and `from` paths are directories, so the rule will apply once files exist. Fix: none now. Re-verify with `npm run lint` after Slice 7.
5. `.github/workflows/bmtech-website-ci.yml:36-37`: `npm run e2e` already builds root and sub-path, then `npm run build` builds again. This is wasted CI time, and `lhci` depends on `out/` left over from the e2e script, which is implicit. Fix: drop the extra `build` step and document that e2e leaves a root `out/`, or keep it and note that the step order matters.
6. `.github/workflows/bmtech-website-ci.yml:3-11`: there is no `concurrency` group and no `timeout-minutes`. Fix: add `concurrency: { group: ${{ github.workflow }}-${{ github.ref }}, cancel-in-progress: true }` and `timeout-minutes: 20`.
7. `.mcp.json:5`: `npx @playwright/mcp@latest` is unpinned and runs fetched code. Fix: pin a version, or confirm the user wants this file.
8. `CLAUDE.md:42-60` (the Next.js blocks): `next dev` generated these. They are tool-written and say removal "only re-creates the change". They add a "This is NOT the Next.js you know" rule, which is acceptable guidance. `node_modules/next/dist/docs` exists and `AGENTS.md` resolves to `CLAUDE.md` (symlink checked). They are 19 lines of generated text in the hand-written project memory. Fix: keep them if the user wants, but decide this explicitly. Do not commit them silently.
9. `e2e/smoke.spec.ts` and `playwright.config.ts:12-18`: only Desktop Chrome is configured, so there is no mobile viewport. This is fine for Slice 1 (SPEC §11 needs mobile for journeys, which come later). Fix: none now.

## NIT

1. `.github/workflows/bmtech-website-ci.yml:24-25`: actions pinned to `@v4` tags, not SHAs. Fix: pin to SHAs if the repo's other workflows do.
2. `tests/unit/sanity.test.ts:14-16`: `runs vitest` (1+1) is a placeholder with no value. Fix: delete it.
3. `vitest.config.ts:1`: Vite warns that the config is ESM loaded as CommonJS. Fix: set `VITE_CONFIG_NATIVE_IGNORE_WARNING` or rename to `.mts`.
4. `.pre-commit-config.yaml:2`: the comment "fail until then" is now stale. Fix: remove it.
5. `lighthouserc.json:4-5`: `/index.html` URLs rely on `staticDistDir`. This is fine, and upload target is `filesystem` (stays local). No change.
6. `scripts/serve-static.mjs:70-73`: the `..` check is redundant with the `startsWith(root + sep)` check on line 88, which is the real defence. Symlinks inside `root` would be followed (not an issue for `out/` builds). Fix: none needed.
7. `e2e/smoke.spec.ts:49`: the selector `a[href$="/${slug}/"], a[href="${slug}/"]` is looser than needed. Fix: assert the exact `href` for each project.
8. `.gitignore:19-20`: `# OS` comment covers `e2e-dist/` too. Fix: move `e2e-dist/` under build output.

## Verified OK (no finding)

- `serve-static.mjs` binds 127.0.0.1, allows only GET and HEAD, decodes then rejects `..` and NUL, and resolves against `root`. The `Location` headers use only `url.pathname`, which always starts with a single `/` (a `//host` request URL cannot yield an off-site redirect, because the host part is dropped). No open redirect or traversal.
- `next.config.ts:5-9` rejects a `BASE_PATH` without a leading `/` or with a trailing `/`. Unit tests cover both and a valid value.
- Network guard allows only same-origin with the `baseURL`, `data:` and `blob:`. The allow list is not too wide.
- `npm audit`: 4 moderate, all in the dev-only chain `@lhci/cli` > `chrome-launcher` > `rimraf` > `glob` (a glob `ignore` bypass). `--omit=dev` reports 0, so no shipped code is affected. The only suggested fix is a breaking downgrade to `@lhci/cli@0.3.3`. Fix: accept and log in NOTES.md.
- `lang="en"`, one `<main>`, one `<h1>` per page, link text is distinct, and text colors (gray-900, gray-800, blue-800 on white) pass contrast. There is no `<header>` or `<nav>` landmark, which is fine for placeholders.
- `.gitignore` covers `.env`, `.env.*.local`, `CLAUDE.local.md` and build output. `.env.example` has names only. No secrets found.
- Chrome for `lhci`: `ubuntu-latest` runners ship Google Chrome, and `chromeFlags` include `--no-sandbox`.
- Scope: no UI, tokens, content or deploy. Agent definitions exist in `.claude/agents/`. `.claude/settings.json` is not in the Slice 1 list but is harmless.

## Acceptance criteria evidence

| Criterion | Evidence or gap |
| --- | --- |
| `dev` and `build` (static export), incl. non-empty `basePath` | `next.config.ts` plus unit tests. Build and dev not run by me. `out/` and `e2e-dist/sub` exist from an earlier run. Gap: no evidence from me. |
| Strict TS | `tsconfig.json:7` strict, plus `noUncheckedIndexedAccess`. Typecheck clean. |
| ESLint with import-boundary rule | `eslint.config.mjs:27`. 8 tests in `boundary-rule.test.ts` pass (4 reject, 4 allow). |
| Prettier | `format:check` clean. |
| Vitest | 13 tests pass. |
| Playwright, one smoke test per route | `e2e/smoke.spec.ts` covers 3 routes. Not run by me. |
| One run under sub-path | `playwright.config.ts:14-17`, `/preview/e2e`. Not run by me. |
| Network guard fails on non-same-origin | Implemented (`e2e/fixtures.ts`). Gap: no negative test (SHOULD FIX 1). |
| Lighthouse CI, loose thresholds, all routes | `lighthouserc.json`, 3 URLs, 0.6 and 0.8 and 0.8. Not run by me. |
| CI workflow runs all checks | Workflow runs format, lint, typecheck, test, e2e, build, lhci. Gap: awaits approval (BLOCKING 2). |
| Agent definitions created | `.claude/agents/` has 3 files. |
| README documents commands | Gap: `README.md` is empty (BLOCKING 1). |
