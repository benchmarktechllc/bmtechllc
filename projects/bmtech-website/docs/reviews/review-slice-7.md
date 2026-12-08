# Review: Slice 7 (Blueprint shell and systems map), uncommitted diff

Checks run: typecheck clean; lint clean; format:check clean; `npm test` 15 files / 249 tests pass; `npm run e2e` 64 passed, 14 skipped (root + subpath). Screenshots at 360, 768, 1280: no horizontal overflow, fonts load (7 faces), layout correct. `npm audit`: 4 moderate, all in the existing `@lhci/cli` chain (rimraf/glob/chrome-launcher); nothing from `@radix-ui/*`, `react-remove-scroll`, `use-sidecar` etc.

## BLOCKING

1. docs/SPEC.md and docs/DECISIONS.md not updated (CLAUDE.md: "a behavior change updates SPEC in the same slice"). Needed:
   - SPEC §6a: Blueprint shell (rail at >=1024px, "Contents" drawer below, skip link); `isCurrentPath` rule (trailing slash ignored, `/blueprint` matches exactly only, sub-paths match by prefix); systems map = ARIA tabs (roving tabindex, ArrowLeft/Right wrap, Home/End, panel `tabIndex=0`), `buildSystemsMap` groups agents by function in source order and throws on unknown `functionId`; token set and self-hosted fonts.
   - SPEC §6b "Unknown routes": mechanism is `/blueprint/page-not-found` built as a page then copied to `out/blueprint/404.html` by `scripts/concept-404.mjs` (runs in `npm run build` and `build-e2e.mjs`); relies on the host serving the nearest `404.html` (Cloudflare Pages; unverified, GitHub Pages serves only the root one); `serve-static.mjs` emulates this; `/blueprint/page-not-found/` itself is a 200 noindex route.
   - SPEC §10 or DECISIONS: new dependency `@radix-ui/react-dialog` (+ transitive set), Source Serif 4 and IBM Plex (OFL, license files committed, Plex Latin-1 subsets), why `build` is now `next build && node scripts/concept-404.mjs`.
   - DECISIONS: why `prefetch={false}` on Blueprint links (see SHOULD FIX 2) and why the 404 is a copied page and not `not-found.tsx`.

## SHOULD FIX

1. e2e/blueprint-shell.spec.ts:51-60 "clicking a drawer link navigates and closes the drawer" navigates to `/blueprint/catalog`, which does not exist yet, so it lands on the Blueprint 404 and only asserts the URL. If routing silently broke into a hard-navigation fallback it would still pass. Assert a heading on the target, or target `/blueprint` from a non-home page (e.g. start on `blueprint/nope/`, open drawer, click Overview, expect the tablist).
2. src/concepts/blueprint/shell/RailNav.tsx:233 and home/BlueprintHome.tsx:23,30: `prefetch={false}` is unscoped and undocumented (the 404 `Link` at not-found/BlueprintNotFound.tsx:21 and Brand lack it, so it is inconsistent). It exists only because targets do not exist yet. Add a comment with a removal condition ("remove when Slices 8-12 land") and record in DECISIONS/NOTES; otherwise the next slice leaves it in permanently. Same applies to Slice 7 CTAs and all 6 nav items pointing at 404s: acceptable by scope, but note it in NOTES so a demo of this slice is not mistaken for broken.
3. e2e/blueprint-shell.spec.ts:194-205 reduced-motion test has no control: it never shows the duration is non-zero without reduced motion, so a regression that removed the transition classes entirely would still pass. Add the same check under `reducedMotion: "no-preference"` expecting a non-zero duration (the tabpanel has `starting:opacity-0`, so check `transitionDuration` is `0.2s`).
4. scripts/concept-404.mjs has no test. Failure path (missing source, exit 1) and the copy are untested; `build-e2e.mjs` covers only the happy path. Add a unit test that runs it against a temp dir (missing source exits 1 with message; present source writes `blueprint/404.html`). `build-e2e.mjs:18` also ignores `c.error` (spawn failure gives `status` null, which does exit 1, so OK, but prints nothing useful).
5. src/concepts/blueprint/shell/MobileDrawer.tsx:183-206: if the viewport grows to >=1024px while the drawer is open, the modal stays open over the desktop layout (header with trigger is `lg:hidden`, so the user can still Esc/Close, but it is odd). Close on a `(min-width:1024px)` media query change, or accept and note.

## NIT

- src/app/blueprint/page-not-found/page.tsx: the source route is publicly reachable with HTTP 200 (noindex is set, tested). Acceptable; mention in SPEC.
- scripts/serve-static.mjs:98-104 loop condition is hard to read (`for (...;)` with the update inside); a `while` would be clearer. Behavior verified correct for `/blueprint/nope/` and `/nope/`; traversal handling unchanged.
- tokens.css:67-69 contrast comments are accurate: computed muted/paper 6.66, muted/raised 7.20, accent/paper 6.65, white/accent 7.31, ink/paper 15.83, focus/paper 6.10. `--bp-rule` is 1.52:1 on paper; it is used for the tab buttons' unselected borders and the card border (components/borders, WCAG 1.4.11 asks 3:1 for UI component boundaries). The unselected tab buttons have visible text and a raised fill, so this is arguable; consider a darker border for interactive tabs.
- Drawer title, trigger and nav all share the name "Contents" (MobileDrawer.tsx:188,197; RailNav.tsx:225). Not a violation (axe clean) but "Menu"/"Site contents" for the trigger would be clearer for screen-reader users.
- boundary-rule.test.ts:182 uses `await import("node:fs")` inside a loop instead of a top-level `readFileSync` import.
- tests/unit/blueprint-nav.test.ts and systems-map.test.ts are meaningful (negative case for unknown functionId, order, once-only placement); no vacuous tests found, except the two items above.

## Verified OK
- Tokens and type: scoped `[data-concept="blueprint"]` tokens, Tailwind theme bridge, self-hosted fonts via `next/font/local`, licenses committed (Adobe/IBM OFL 1.1); no runtime font request.
- Mobile drawer: Radix Dialog, focus trap, Esc closes, focus returns to trigger, link click closes (e2e), axe clean with drawer open.
- Systems map: full tabs pattern, keyboard operable (Arrow, Home, End, wrap, roving tabindex), department selection swaps agent list (e2e + unit).
- Blueprint 404: returns 404 with Blueprint chrome under `/blueprint/*` on root and sub-path builds; root `/nope/` keeps the root 404; home link is base-path correct.
- Responsive: 360 and 768 (drawer, no overflow, checked manually) and 1280 (rail, sticky) verified.
- Reduced motion: transitions gated by `motion-safe:`; zero durations verified (control missing, see SHOULD FIX 3).
- Security: no `dangerouslySetInnerHTML`, no fetch/URLs in Blueprint source, no secrets; audit adds nothing for the new dependency.
- Boundaries: no import from control-room or other concept; only `core`, `content`, `ui` shared (lint and new boundary test pass).
- Labelling: map has a Simulated badge and "Illustrative" copy; no client names, logos, testimonials or result claims in the copy.
- Scope: only shell, home and 404 added; other Blueprint pages absent.
- `aria-current` normalization: trailing slash and `/blueprint` exact-only rule covered by unit tests.

## Resolution (2026-12-08)
BLOCKING 1 fixed (SPEC §6a, §6b; DECISIONS). SHOULD FIX 1-5 fixed with tests (drawer navigation assertion, reduced-motion control, `tests/unit/concept-404.test.ts`, `prefetch` comments, drawer closes at 1024px). NITs fixed: serve-static loop, build-e2e error message, boundary test import. Remaining NITs are open. Final: typecheck, lint, format clean; 251 unit tests; e2e 66 passed, 14 skipped.
