# Notes

Session handoff: next steps and open questions. Updated at wrap-up.

## 2026-11-30: Slice 1b committed, full e2e still to run

State: Slice 1b (Vance restyle) is committed but NOT ticked done in TASKS.md, because the full `npm run e2e` (both projects) and `npm run screenshots` have not run against the final build.

- Third test-fix cycle (user approved): `tests/e2e/mobile.spec.ts:43` (Vance nav links >= 44px) now passes on Pixel 7 against the production build. The builder changed no files: `vance.css` already carried a `min-height` fallback, and the earlier 17px reading came from an older artifact.
- Review fixes applied (user approved): hero focus ring (`outline-color: var(--accent-fg)`), `translate="no"` on the sr-only brand span only, data-driven "Photo credits" on the print route (`src/data/vance/credits.json`, `parsePhotoCredits`), project summaries/alt text matched to their photos, "Martin House" removed from CREDITS.md. `@tailwindcss/postcss` pinned to exactly 4.3.3 (DECISIONS.md §2).
- Checks run at commit time: `npm run typecheck`, `lint`, `format:check`, `test` (320 unit tests) pass; `npm run build` (Turbopack) succeeded on this runner, so the earlier Turbopack panic may be gone. `public/vance/portfolio.pdf` regenerated from the new build (4 pages, with photo credits).
- Full e2e run (HEAD 3a05bb0, Turbopack build, both projects): 528 passed, 1 failed, 25 skipped (the 25 are mobile-only tests that self-skip on desktop). All 32 `@screenshot` tests passed. The Halvorsen hero contrast failure and the console-guard self-tests from the earlier webpack artifact no longer fail (the self-tests use `test.fail()` and show a ✘ in the list reporter but count as passed).
- Mobile print overflow (`tests/e2e/mobile.spec.ts:11`, `[mobile] /vance/portfolio/print has no horizontal overflow`): fixed in cycle 4 (user approved a fourth cycle). Root cause: the "Photo credits" `<li>`s printed long `sourceUrl`s as one unbreakable word, which widened the scrollable area (scrollWidth 804 vs 412 on Pixel 7). A box-based probe missed it because the overflow was inline text, not element boxes. Fix: `[overflow-wrap:anywhere]` on the credits `<li>` in `src/app/vance/portfolio/print/page.tsx`. Measured on a dev server: 412/360/1280px all fit, in screen and print emulation. typecheck, lint, format:check and the 320 unit tests pass.
- NOT YET VERIFIED at commit time: the post-fix full `npm run e2e` (tester run in progress when this was committed), so `mobile.spec.ts:11` is not yet confirmed passing on a production build. `public/vance/portfolio.pdf` has not been regenerated since the credits now wrap, and Slice 1b is still not ticked in TASKS.md.
- Next step: read the tester's post-fix e2e result. If green: regenerate the PDF (`PDF_BASE_URL=http://127.0.0.1:<port> npm run make:pdf` against a server on the new build), tick Slice 1b in TASKS.md, commit. If `mobile.spec.ts:11` or anything else still fails: stop and show the user, since four cycles are used and a fifth needs explicit approval. Also review the mobile vance-print screenshot by eye.
- Open for the user: `pantry-first-family-kitchen` uses "Hamptons Kitchen Design 1" (JessofWoodnCo), which looks like a real firm's own marketing image; consider swapping it. Lakeside Galley and Quiet Oak photos are real but dated listing shots.
- Not verified: that Tailwind does not run twice under Turbopack with `postcss.config.mjs`; the focus-ring rule's specificity in a browser. Per-site fonts do load separately (checked by fetching each site's CSS).
- Not committed (not Slice 1b): `.codex/`, `.agents/`, `docs/superpowers/` (Codex/Claude compatibility work).
- Unfixed review NITs: unused `--vance-headline-line` in `Hero.tsx`; `key={line}`/`key={s.label}` in `Hero.tsx`/`HeroStats.tsx`; `ProjectCard` comment says "Preload"; header/footer `max-w-7xl` vs content `max-w-6xl`; redundant `--radius: 0` on book-page inputs (`vance.css`); hard-offset-shadow test should check zero blur; footer links under 44px (Slice 1 backlog).

## 2026-11-30: Pending (user request)

- Restyle Halvorsen Pierce after `designs/two.png` (FORMA mock: cream ground, large serif headline over a full-bleed photo, dark square buttons) as its own slice after Slice 1b. Same process as 1b: architect plan, SPEC §3.2/§6 + DECISIONS update, full slice loop. Watch for: two.png's feel is close to Marrow's spec (serif, warm stone, generous spacing), so the plan must keep Halvorsen and Marrow distinct (Marrow isn't built yet).

## 2026-11-30: Slice 2 done

Next: Slice 3 (Atelier Marrow), via `/new-slice 3`.

Decisions made this slice:
- Case-study unknown slugs use `notFound()` with the themed "Case study not found" page. They return a real 404 on every hit because `partialPrefetching: false` (see DECISIONS.md §5). No `src/proxy.ts` yet; Slice 5 creates it.
- New deps `leaflet@1.9.4`, `react-leaflet@5.0.0`, `@types/leaflet@1.9.23` (exact).
- Both forms take attachments (TASKS AC read literally; SPEC §3.2 only mentions the RFP). Subcontractor field "Insurance certificate and licenses" sits at the end of the form so the error summary follows `SUB_FIELD_ORDER`.
- Halvorsen theme sets `color-scheme: dark` (resolves the Slice 0 NIT for halvorsen; cinderwell still pending for Slice 5).
- New shared components: `DemoForm`, `Field`, `ErrorSummary`, `AttachmentField`, `ProjectMap`/`ProjectMapLeaflet`, `ProjectSelection`; `FilterableGrid` gained `useFilteredItems()`. Slice 3 forms should reuse `DemoForm`/`Field`.
- Tests: the console guard records `text @ url`; the `tiles` fixture ("stub"/"block") keeps e2e off the real OSM servers.

Before any client use:
- `public/images/halvorsen/*.webp` (21) are generated placeholders, the same as Vance. Supply licensed photos at the same paths (hero 1920x1080, others 1200x800), update `alt`/`CREDITS.md`.
- The live demo loads real OpenStreetMap tiles (user approved). After 2 tile errors or 8 s without a tile, the map falls back to a list permanently, with no retry. Check on the venue Wi-Fi.

Carried over from the Slice 2 review (NITs, not fixed):
- `key={f}` on file-name lists in `RfpForm.tsx:87` and `SubcontractorForm.tsx:98`: duplicate keys for same-name files; use `name:size`.
- Leaflet's default `.leaflet-container` background isn't a theme token (`ProjectMapLeaflet.tsx:138`); add `bg-surface`.
- Next emits a duplicate `meta robots noindex` on the not-found page (harmless; the test uses `.first()`).
- Counts in the copy: "Twelve recent projects" (`projects/page.tsx:19`), "two case studies" (`not-found.tsx:14`).
- `WORKERS_COMP` options are written inline in `SubcontractorForm.tsx` instead of `forms.json`.
- A selection hidden by a filter comes back when the filter is cleared (`ProjectSelection.tsx:55-58`).
- Copy: "full-floor retrofit" vs "22 floors upgraded" in `case-studies.json`; British spellings ("storeys", "Programme") for an NYC firm.
- `parse-halvorsen.ts` `BOROUGHS` repeats `taxonomy.json`; sector and value band aren't checked against the taxonomy.
- Web guidelines: no `spellCheck={false}`/`name` on inputs; "This field is required" has no next step; no `aria-current="page"` in the header nav; `color-scheme` is set on the theme div, not `<html>`; stats could use `tabular-nums`.
- The 14 s hero zoom is longer than the 5 s auto-motion guideline (it runs once and respects reduced motion).
- On mobile the map shows above the list but comes after it in tab order (deliberate trade-off for desktop).
- Not judged: hero text contrast over the photo; touch panning on the 288px mobile map (needs a real device).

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
