# Notes

Session handoff: next steps and open questions. Updated at wrap-up.

## 2026-11-30: Slice 1 done

Next: Slice 2 (Halvorsen Pierce), via `/new-slice 2`.

Decisions made this slice: Vance filters on Category + Year; booking is slot-only (no name field); filter state uses `replaceState`; `make:pdf` script added and `public/vance/portfolio.pdf` is committed.

Before any client use:
- `public/images/vance/*.webp` are generated gradient placeholders (Unsplash/Pexels refused automated downloads: 401/403). Supply licensed photos by hand at the same paths and aspect ratios (projects 3:2 at 1200x800, portrait 4:5 at 640x800), set each `alt` from its `photoBrief` in `src/data/vance/*.json`, update `public/images/CREDITS.md`, then `npm run build && npm run make:pdf`.
- `public/images/CREDITS.md` first line still says photos are Unsplash/Pexels; reword while placeholders remain.

Carried over from the Slice 1 review (NITs, not fixed):
- `BookingCalendar`: `aria-pressed` buttons for a single choice (a radiogroup fits better); no `hover:` state on slot/Confirm buttons; the error message could say what to do next.
- A second tab can book a slot another tab already booked (add a `storage` event listener).
- Portfolio Suspense fallback has no controls, so a filtered deep link flashes 9 cards then 3, with layout shift.
- `nextDayISO` uses browser-local date; computing `from` in `av.timezone` would be tidier (no past slots possible today).
- `print:hidden` sits mid-class-list in `ResetDemoButton`.
- Test gaps: the Auckland timezone e2e test passes partly because Dec 10 falls in every window; axe doesn't scan the booked or empty-filter states; the PDF test doesn't check the PDF contains the brand/fictional label.
- Slices 3–5 must render `SimulatedNotice` inside a `SimulatedNoticeRegion`, or it won't be announced.

Slice 0 NITs resolved this slice: persistent live region, validate-at-load (vance only), skip link (vance), `translate="no"` on the brand, `:focus-visible` in `@layer base`. Remaining Slice 0 NITs below still stand.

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
