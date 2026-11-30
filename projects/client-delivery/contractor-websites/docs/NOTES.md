# Notes

Session handoff: next steps and open questions. Updated at wrap-up.

## 2026-11-30: Slice 3 done (committed with known review findings)

Next: Slice 4 (BrightFrame Build), via `/new-slice 4`. Keep BrightFrame's cyan clearly cyan (hue about 185-195) and its look rounded and gradient-led, or it blurs with Marrow's blue (`#22418b`, hue about 222, 41 degrees from BrightFrame's violet; a unit test enforces >= 35).

Verification (Turbopack production build, tester cycle 1): typecheck, lint and format:check clean; 522 unit tests pass; `npm run e2e` gave 778 passed, 0 failed, 48 skipped (the console-guard self-test shows a ✘ but counts as passed). One test-fix cycle was used (36 e2e tests blocked because `src/data/marrow/index.ts` used `@/` aliases that Playwright's loader can't resolve; fixed with relative imports).

What happened this slice:
- Marrow was restyled after `designs/three.png` (user choice): white ground, deep blue `#22418b`, Poppins / Open Sans, "Architectural modern", solid header bar, hero with an overlapping accent panel, no slide dots (DECISIONS §2). This retired the Slice 2b gate "Halvorsen bg lighter than Marrow's"; it is replaced by a warm-vs-cool ground test.
- Scope cuts by the user: 2 before/after pairs (not 3), 4 gallery photos in total (Kitchens 2, Bathrooms 1, Inspiration 1).
- The reviewer was reinstated by the user mid-slice and ran once. The user chose to commit without fixing its findings.
- Plan: `docs/superpowers/plans/2026-11-30-slice-3-marrow.md`.

Known review findings, NOT fixed (fix first thing next session or in a small follow-up):
- BLOCKING: `src/app/marrow/_components/marrow.css` (`[data-hero-scrim]`) and `Hero.tsx` (`data-hero-media`, `data-hero-scrim`) use the same attribute names as Halvorsen's `hero.css`. Stylesheets are global, so after client-side navigation (showcase -> Halvorsen -> showcase -> Marrow -> Halvorsen) Marrow's accent-based scrim can darken Halvorsen's hero behind its dark headline, and Halvorsen's 14 s zoom can apply to Marrow's hero. Reasoned from React 19 stylesheet behavior, not reproduced. Fix: scope Marrow's rules under `[data-theme="marrow"]` (the theme-contrast regex still matches), disable the zoom there, and add an e2e that navigates client-side through that path and checks the Halvorsen hero's contrast; consider scoping Halvorsen's `hero.css` the same way.
- SHOULD-FIX: Marrow `Hero.tsx` h1 lines have no space between them (copy Halvorsen's `{" "}`); CTA-band focus ring is `--fg` on the accent band (about 1.8:1; use `--accent-fg`); `UploadPreview` rejection messages have no live region; its rejection messages persist after a successful submit.
- NITs: duplicate React keys for same-name files (`UploadPreview.tsx:110`, `ConsultInquiryForm.tsx:88`); unscoped `dialog :focus-visible` in `marrow.css:43`; one-photo gallery tabs still show Previous/Next in the lightbox; slider lacks PageUp/PageDown; `ConsultEstimate.tsx` imports all of `@/data/marrow` into the client bundle; the size error flashes per keystroke and the handoff link keeps the old size for 300 ms; `home.hero.eyebrow` is validated but never rendered; alt text calls the placeholder illustrations photos ("Illustration of..." until real photos arrive).
- Tester polish: the mobile header wraps to 3 rows under a 2-row banner (about 300 px of chrome before the hero); the testimonials grid leaves a ragged gap on desktop; consult slot buttons repeat the date.
- Docs still owed: DECISIONS §2 should record that `/marrow/consult` recomputes the estimate in the browser with `calculateEstimate`, that the consult page uses two small Suspense boundaries (the form is not in the initial HTML), and that the Marrow images are placeholders; SPEC §7.1 should list `BeforeAfterPair`, `GalleryTab`, `MarrowHome`, `PhotoMeta`, `PhotoRejection`.

Before any client use:
- All 9 Marrow images (`public/images/marrow/*.webp`) are generated vector placeholders (see CREDITS.md). Replace them with licensed photos at the same paths and sizes (hero 1920x1080, pair images 1500x1000, gallery 1200x800), update alt text, and run `rm -rf .next/cache/images`.
- Not judged: visual fidelity to `three.png` beyond the tester's look, touch behavior on a real device, hero contrast over a real photo.

## 2026-11-30: Slice 2b done

Next: Slice 3 (Atelier Marrow), via `/new-slice 3`. The reviewer step is back (reinstated by the user on 2026-11-30, during Slice 3): run it after the tester's gates pass, as `CLAUDE.md` describes.

Verification (Turbopack production build): lint, typecheck, format:check clean; 343 unit tests pass; `npm run e2e` gave 553 passed, 0 failed, 29 skipped (the console-guard self-tests show a ✘ but count as passed). One test-fix cycle was used (mobile Scroll cue).

What happened this slice:
- Halvorsen restyled "Editorial corporate" after `designs/two.png` (ivory, Playfair Display / Hanken Grotesk, ink accent). The mobile hero height is `min-h-[calc(100svh-14.5rem)]`: 14.5rem is the current demo banner plus header height, so a taller banner or header would break the Scroll cue test again.
- Scope grew at the user's request, folded into 2b: the hero and four project photos are user-supplied Unsplash images (Unsplash License; author "Unsplash contributor" because Unsplash blocks automated lookups); the project list is cut from 12 to 4 (Kestrel Point, Meridian Hall, Queensbridge, Astor Lane); the case-study galleries are removed entirely (component, `gallery` field, 8 images, credits). `taxonomy.json` is unchanged because it feeds the RFP and subcontractor forms.
- `CLAUDE.md` gained a gotcha: replacing a photo at the same path keeps serving the old one until `.next/cache/images` is cleared.

Before any client use:
- The hero is a residential-style living room (user's choice), not an institutional interior as SPEC 3.2 describes; the hero is also upscaled about 20% from 1700x896, so it may look soft on large screens.
- Not judged: hero text contrast over the new photo (the contrast gate is token-based and does not test the photo).
- Marrow, BrightFrame and Cinderwell photos are still to come in their slices.

## 2026-11-30: Slice 1b done

Next: restyle Halvorsen Pierce after `designs/two.png` (see "Pending" below), then Slice 3 (Atelier Marrow) via `/new-slice 3`. The user decided to skip the reviewer step from here on (reversed 2026-11-30: the reviewer is back from Slice 3 on).

Verification (post-fix, Turbopack production build): `npm run e2e` on Desktop Chrome + Pixel 7 gave 529 passed, 0 failed, 25 skipped (the 25 are mobile-only tests that self-skip on desktop; the console-guard self-tests use `test.fail()` and show a ✘ in the list reporter but count as passed). `mobile.spec.ts` re-run on its own: 23 passed on mobile, including `:11` for `/vance/portfolio/print` and `:43` (nav links >= 44px). `typecheck`, `lint`, `format:check` and 320 unit tests pass. The Halvorsen hero contrast failure from the earlier webpack artifact no longer reproduces.

What happened this slice:
- Four test-fix cycles were used (cycles 3 and 4 explicitly approved by the user). Cycle 3 (nav height) needed no code change: `vance.css` already had a `min-height` fallback and the old 17px reading came from an older artifact. Cycle 4 fixed the mobile print overflow: the "Photo credits" `<li>`s printed long `sourceUrl`s as one unbreakable word (scrollWidth 804 vs 412); fixed with `[overflow-wrap:anywhere]` in `src/app/vance/portfolio/print/page.tsx`. A box-based probe missed it because the overflow was inline text.
- The reviewer ran once on Slice 1b. Its fixes were approved by the user: hero focus ring (`outline-color: var(--accent-fg)`), `translate="no"` on the sr-only brand only, data-driven "Photo credits" on the print route (`src/data/vance/credits.json`, `parsePhotoCredits`), summaries/alt text matched to photos, "Martin House" removed from CREDITS.md, `@tailwindcss/postcss` pinned to exactly 4.3.3 (DECISIONS.md §2).
- `public/vance/portfolio.pdf` was regenerated from the post-fix build (4 pages, with photo credits).
- `npm run build` (Turbopack) works on this runner now; the earlier "panics" note is out of date.

Before any client use:
- `pantry-first-family-kitchen` uses "Hamptons Kitchen Design 1" (JessofWoodnCo), which looks like a real firm's own marketing image; consider swapping it. Lakeside Galley and Quiet Oak photos are real but dated listing shots.
- Halvorsen images are still generated placeholders (see the Slice 2 entry).
- Not verified: that Tailwind does not run twice under Turbopack with `postcss.config.mjs`; the focus-ring rule's specificity in a browser; a human look at the mobile `vance-print` screenshot and the PDF pages. Per-site fonts do load separately (checked by fetching each site's CSS).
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
