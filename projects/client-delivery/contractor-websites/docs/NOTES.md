# Notes

Session handoff: next steps and open questions. Updated at wrap-up.

## 2026-11-30: Slice 0 done

Next: Slice 1 (Teodor Vance), via `/new-slice 1`.

Carried over from the Slice 0 review (NITs, not fixed):
- Dark themes (halvorsen, cinderwell) still get `color-scheme: light` from `src/styles/themes.css`; native inputs/scrollbars will look light. Decide before Slice 2/5 forms.
- `:focus-visible` in `src/app/globals.css` is unlayered and beats Tailwind utilities; wrap in `@layer base` before components set their own focus styles.
- Reset demo has no confirm/undo; for Slice 5 decide whether the cinderwell reset also clears the `cw_demo` cookie.
- `SimulatedNotice` mounts `role="status"` pre-filled; use a persistent live region when Slice 1 renders it conditionally.
- No skip link yet; add one when site headers/nav land. Consider `translate="no"` on brand names.
- Root `<title>` "Contractor Website Showcase" differs from the header "Contractor website demos · BMTech".
- Site brand/title come from `@/data/showcase`; once `src/data/<site>/` exists, pick one source.
- Existing `src/data/*/index.ts` assign JSON straight to literal-union types; copy the `parseShowcaseCards` validate-at-load pattern.
- Test gaps: guardrails scan only `.tsx`; `--danger`/`--success` contrast not gated; font test checks declared family, not `document.fonts`.
- `npm run e2e` also runs the 12 `@screenshot` tests (consider `--grep-invert @screenshot`; needs package.json change, ask first).
- Vitest warns that `vitest.config.ts` loads as CommonJS (fix: rename to `.mts` or `"type": "module"`).

Environment: Playwright needed Chromium system libs (`sudo npx playwright install-deps chromium`, done on this workstation). `next build`/e2e need internet for Google Fonts.
