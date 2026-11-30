# Tasks

Every slice runs the loop in `CLAUDE.md`: architect plan → user approval → tester writes failing tests from the acceptance criteria → backend-dev + frontend-dev implement until they pass → reviewer → BLOCKING findings shown → commit after user go-ahead. A slice gets at most two test-fix cycles. "Test and typecheck commands pass" means `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` and `npm run e2e` (Desktop Chrome + Pixel 7, against `next start`) all exit 0, with the SPEC §9 bar met.

Precondition (setup, after approval of these docs): the app is scaffolded with `create-next-app`, with placeholder routes, empty theme files, typed placeholder data, tooling (Prettier, Vitest, Playwright, pre-commit), `README.md`, `CLAUDE.md`, agent files, hooks, commands and skills in place.

## Slice 0: Showcase and site shells (done 2026-11-30)
Goal: The presenter opens `/` in a local production build, sees five themed demo cards and reaches all five site routes, each already in its own theme with the demo banner.
Context: SPEC.md sections 2, 3.0, 6, 8, 9; follow the pattern in `src/app/layout.tsx` (scaffold root layout)
Acceptance criteria:
- `/` shows five cards in build order, each rendered in its site's `data-theme` with the brand name, type tag, style name, three features and an "Open demo" link.
- `/vance`, `/halvorsen`, `/marrow`, `/brightframe` and `/cinderwell` each return 200 and render a placeholder home in their own theme (distinct fonts, accent, radius per SPEC §6).
- `DemoBanner` ("Fictional company · BMTech demo · Back to showcase", plus Reset demo) renders on every route through the layouts, not page code; "Back to showcase" returns to `/`.
- The five files in `src/styles/themes/` define all 14 tokens for their theme; `SimulatedBadge` and `SimulatedNotice` exist with a smoke test.
- Playwright config, axe helper, label-assertion helper and the console-error guard are in place and reusable.
- Tests cover all six routes returning 200, banner presence per route, card links, theme attribute per site, axe on each route, mobile viewport; test and typecheck commands pass
Out of scope: any site features, sim API routes, imagery beyond one hero photo per card, agent or skill configuration changes.

## Slice 1: Teodor Vance, Builder (done 2026-11-30)
Goal: A visitor reads Teodor's story, filters his portfolio, downloads his portfolio PDF and books a consultation slot.
Context: SPEC.md sections 3.1, 4, 5 (journey 1), 7.1, 7.2; follow the pattern in `src/app/vance/layout.tsx` and `src/components/shared/DemoBanner.tsx`
Acceptance criteria:
- Home shows the bio, career timeline, certifications, testimonials and three reference cards, all loaded from `src/data/vance/*.json`.
- `FilterableGrid` filters projects by category with the count and an empty state; the filter state is reflected in the URL query.
- "Download portfolio (PDF)" downloads `public/vance/portfolio.pdf`, produced by `npm run make:pdf` from a print route.
- `/vance/book` shows `BookingCalendar` with slots from `GET /api/sim/availability`; booking a slot shows `SimulatedNotice`, then removes the slot after reload (localStorage), and Reset demo restores it.
- `SimulatedBadge` is visible on the calendar.
- Tests cover filter combinations and the empty state, the URL-synced filter, PDF download response, availability API (weekly hours, blackouts, determinism), booking → notice → slot hidden → reset, labels, axe, mobile layout; test and typecheck commands pass
Out of scope: other sites' pages, the map, the estimator, chat; restyling shared tokens for other themes.

## Slice 2: Halvorsen Pierce Construction (done 2026-11-30)
Goal: A visitor experiences the cinematic homepage, filters NYC projects on a synced map and grid, reads a case study, and submits an RFP and a subcontractor registration.
Context: SPEC.md sections 3.2, 4, 5 (journey 2), 7.1; follow the pattern in `src/components/shared/FilterableGrid.tsx` and `src/app/vance/page.tsx`
Acceptance criteria:
- The home hero plays its CSS zoom and staged reveal, and shows a static final state under `prefers-reduced-motion`.
- `/halvorsen/projects` filters by sector, borough, year and value band; `ProjectMap` (react-leaflet, client-only) shows only the filtered pins, and clicking a pin highlights and scrolls to its card (and the reverse).
- If tiles fail to load, the list fallback still shows all filtered projects with no console errors.
- Two case-study pages render from data with outcome metrics (the gallery was removed in Slice 2b); unknown slugs return 404.
- The RFP and subcontractor forms validate required fields, list attached file names, and end in `SimulatedNotice`.
- Tests cover filter combinations ↔ pin count, pin ↔ card sync, tile-failure fallback (routes blocked), reduced motion, case-study 404, form validation and simulated submit, labels, axe, mobile; test and typecheck commands pass
Out of scope: the booking calendar, the estimator, uploads with previews, changes to Slice 1 behavior beyond shared-component bug fixes.

## Slice 1b: Teodor Vance restyle (done 2026-11-30)
Goal: The Vance site looks bold industrial yellow/black (after designs/one.png) and uses real photos, with every Slice 1 behavior unchanged.
Context: SPEC.md 3.1, 6, 8, 9; DECISIONS.md §2 (Vance restyle, Vance photos); designs/one.png; follow the pattern in src/app/halvorsen/_components/Hero.tsx (sr-only brand in h1, co-located plain CSS with data-* selectors) and src/styles/themes/halvorsen.css (color-scheme)
Acceptance criteria:
- vance.css defines the 14 tokens from the Slice 1b plan (radius 0, accent #f9d84a, color-scheme dark); all theme-contrast gates pass, and accent also passes 4.5 as text on bg and surface.
- Display font Oswald, body Public Sans via src/styles/fonts/vance.ts; no other site uses either.
- Header: brand + house mark, nav Work (#work), About (#about), Credentials (#credentials), References (#references), and a yellow "Book a consultation" CTA to /vance/book; at 412px every nav link is inside the viewport with no horizontal scroll.
- Hero: full-bleed yellow band; eyebrow, two headline lines and three stats loaded from profile.json `hero`; h1 contains the brand (sr-only) and each headline line in the display font, uppercase; "Book a consultation" (hard offset shadow) and "Download portfolio (PDF)" buttons; a decorative hazard stripe (aria-hidden) follows.
- Home sections, the footer and /vance/book use only tokens and site CSS; no text-muted inside accent bands; hover motion is off under prefers-reduced-motion.
- Every image in public/images/vance/ is a real licensed photo (no generated placeholders) at the same path and size (projects 1200x800, portrait 640x800); CREDITS.md lists each with source page URL, author and licence; no Vance `alt` says "placeholder"; the portrait shows no identifiable face.
- /vance/portfolio/print renders on a white ground under print media; public/vance/portfolio.pdf is regenerated with npm run make:pdf.
- The showcase card shows the new Vance style name ("Bold craftsman") and previews the new accent and display font.
- All Slice 1 tests still pass (filtering, URL sync, PDF download, booking, labels); axe and mobile pass on /vance, /vance/book, /vance/portfolio/print; test and typecheck commands pass
Out of scope: other sites' pages, tokens or images (Halvorsen keeps its placeholders), shared component changes, new features or routes, new dependencies, the Slice 1 NIT backlog.

## Slice 2b: Halvorsen Pierce restyle (done 2026-11-30)
Goal: The Halvorsen site looks editorial corporate (after designs/two.png: ivory ground, serif headline over a full-bleed photo, ink square buttons) with every Slice 2 behavior unchanged.
Context: SPEC.md 3.2, 6, 8, 9; DECISIONS.md §2 (Halvorsen restyle); designs/two.png; follow the pattern in src/app/vance/ (Slice 1b) and src/app/halvorsen/_components/Hero.tsx
Acceptance criteria:
- halvorsen.css defines the 14 tokens (bg #f5f2ec, surface #ebe6dc, fg #1c1a17, muted #5c5850, border #d4ccbe, accent #24221e, accent-fg #f5f2ec, danger #a3301e, success #2f6b45, radius 0, shadow none, motion 160ms), `color-scheme: light`; all theme-contrast gates pass, bg is lighter than Marrow's.
- Display font Playfair Display, body Hanken Grotesk via src/styles/fonts/halvorsen.ts; no other site uses either.
- Hero: aria-hidden scrim outside the zoom layer keeps text contrast over any photo; letter-spaced uppercase eyebrow; h1 (brand sr-only) with three lines of at most 14 characters ("Built for" / "the city's" / "institutions."); "View projects" (accent fill) and "Request a proposal" (outlined) buttons; a Scroll cue (link to #numbers, at least 44x44); zoom, staged reveal and reduced-motion static state unchanged.
- Header: tracked uppercase wordmark, quiet nav, "RFP" as an accent-filled button; at 412px every link is inside the viewport, at least 44px tall, no horizontal scroll.
- Stats band (id="numbers", serif tabular numerals), CTA band (full-width accent, no text-muted inside) and footer use tokens only; inner pages (projects, map, case studies, forms) read correctly on the light ground.
- Hero photo is the user-supplied Unsplash interior (docs/DECISIONS.md §2), converted to WebP at the same path (1920x1080, top-weighted 16:9 crop), listed in CREDITS.md with source page and licence; hero alt describes the photo and never says "placeholder".
- Halvorsen shows 4 projects, not 12: Kestrel Point Medical Pavilion, Meridian Hall Office Retrofit, Queensbridge Research Center, Astor Lane Academy. The other 8 are removed from projects.json, with their images, CREDITS.md lines and any copy or counts that mention them (e.g. "Twelve recent projects"). The two case studies (Kestrel Point, Meridian Hall) stay, without galleries (see the last criterion). Filters, map pins, grid and list fallback stay in sync on 4 projects; taxonomy.json stays unchanged because it also feeds the RFP and subcontractor forms (the projects filter lists only options the 4 projects use, derived from the data); every filter-state test is rewritten to the 4-project data. The 4 project photos (1200x800) are user-supplied Unsplash photos listed in CREDITS.md; the case-study gallery images stay placeholders.
- Showcase card style name is "Editorial corporate".
- All Slice 2 tests pass unedited except theme/font/copy assertions; axe and mobile pass; test and typecheck commands pass
- Case studies have no gallery: the gallery section, `CaseStudyGallery` component, `gallery` field (type, parser, JSON, test helper), the 8 gallery images and their CREDITS.md lines are all removed; case-study pages otherwise unchanged (challenge, approach, metrics, hero photo if any, 404 for unknown slugs).
Out of scope: other sites, shared components, new dependencies or routes.

## Slice 3: Atelier Marrow Renovation (done 2026-11-30)
Goal: A visitor compares before-and-after renovations, browses galleries, gets a renovation cost range and books a consultation with photos and the estimate attached.
Context: SPEC.md sections 3.3, 4, 5 (journey 3), 6, 7.1, 7.2; DECISIONS.md §2 (Marrow restyle); designs/three.png; docs/superpowers/plans/2026-11-30-slice-3-marrow.md; follow the pattern in `src/components/shared/BookingCalendar.tsx`, `src/app/api/sim/availability/route.ts`, `src/app/halvorsen/_components/Hero.tsx` and `src/styles/themes/halvorsen.css`
Acceptance criteria:
- `BeforeAfterSlider` works by mouse drag, touch and keyboard (arrow keys, `role="slider"` with `aria-valuenow`) on two pairs.
- `Gallery` (4 photos: Kitchens 2, Bathrooms 1, Inspiration 1) switches between Kitchens, Bathrooms and Inspiration tabs and opens a lightbox (Esc closes it, arrows navigate).
- marrow.css defines the 14 tokens from the plan (bg #ffffff, surface #f1f4f9, fg #141a26, muted #4f5868, border #d5dbe5, accent #22418b, accent-fg #ffffff, danger #b42318, success #1f7a43, radius 0, shadow none, motion 200ms) and `color-scheme: light`; all theme-contrast gates pass, accent also passes 4.5 as text on bg and surface, accent hue is at least 35° from BrightFrame's, and Marrow's bg is cool while Halvorsen's is warm (supersedes the Slice 2b "bg lighter than Marrow's" gate).
- Display font Poppins, body Open Sans via `src/styles/fonts/marrow.ts`; no other site uses either; Cormorant Garamond and Jost are removed.
- Hero (after designs/three.png): full-bleed photo with an aria-hidden token scrim, a solid accent headline panel overlapping the photo's bottom edge (right-aligned at lg, stacked under the photo on mobile), h1 with the sr-only brand; header is a solid accent bar with nav and a "Book a consultation" CTA, links at least 44px tall at 412px.
- Showcase card style name is "Architectural modern".
- `/marrow/estimate` returns a low–high range with line items from `POST /api/sim/estimate`, which updates as inputs change and is labeled illustrative.
- "Book a consultation with this estimate" carries the estimate to `/marrow/consult`, where the calendar booking and the inquiry with up to five photo previews (type and size validated) end in `SimulatedNotice`.
- Tests cover slider keyboard/drag/touch, gallery tabs and lightbox keys, estimator math (tiers, options, range), estimate handoff, upload validation and preview, simulated submit, labels, axe, mobile; test and typecheck commands pass
Out of scope: the receptionist, lead scoring, the outbox; any server-side storage of photos; shared-component API changes (they only inherit the new tokens); hero slide dots; new dependencies.

## Slice 4: BrightFrame Build
Goal: A visitor chats with the AI receptionist in English or Spanish, submits an intelligent estimate request that is scored and routed, books an appointment and sees the resulting follow-ups.
Context: SPEC.md sections 3.4, 4, 5 (journey 4), 7.2, 7.3; follow the pattern in `src/app/api/sim/estimate/route.ts` and `src/app/marrow/consult/page.tsx`
Acceptance criteria:
- `ChatWidget` is on every BrightFrame page; quick replies and free text resolve the eight intents in EN and ES; "book" opens `BookingCalendar` inline; the fallback offers a handoff.
- The EN/ES toggle switches all site copy and the receptionist language, and persists across pages.
- `/brightframe/estimate` steps through project → budget/timeline → location → uploads → contact with per-step validation and back navigation.
- `POST /api/sim/lead-score` returns the score, tier and breakdown per SPEC §7.3; `LeadScoreCard` shows the breakdown and reason chips, and the Hot, Warm and Nurture paths each show their next step.
- `/brightframe/outbox` lists the email and SMS messages generated by `POST /api/sim/followups` for the user's actions, labeled "nothing was sent".
- Tests cover each intent in both languages, the language toggle persistence, step validation, scoring boundaries (39/40, 69/70) and the three tier paths, outbox contents per path, labels, axe, mobile; test and typecheck commands pass
Out of scope: any LLM or external API, languages beyond EN/ES, multilingual on other sites.

## Slice 5: Cinderwell Contracting
Goal: A client logs into the demo portal, tracks progress, milestones and schedule, browses photos and documents, approves a change order and reviews invoices.
Context: SPEC.md sections 3.5, 4, 5 (journey 5), 7.1, 7.2; follow the pattern in `src/app/api/sim/lead-score/route.ts` and `src/components/shared/ResetDemoButton.tsx`
Acceptance criteria:
- Without the `cw_demo` cookie, any `/cinderwell/portal/*` URL redirects to `/cinderwell/login`; "Fill demo login" then submit lands on the dashboard; wrong credentials show an error; logout clears the cookie.
- The dashboard shows progress %, budget used, days remaining, a milestone tracker and an upcoming-events calendar from seed data.
- Files shows dated site photos (lightbox) and documents with a working download of the sample PDF.
- Approving or rejecting a change order (with a comment) updates its status, the budget figures and the notification bell's unread count, and the change persists across reloads until Reset demo.
- Invoices show status and totals; "Pay" is disabled with a Simulated tooltip.
- Tests cover the guard redirect for each portal route, login success and failure, logout, the approve and reject effects on budget and notifications, persistence and reset, invoice totals, labels, axe, mobile; test and typecheck commands pass
Out of scope: multiple users or projects, real auth libraries, payments, email or push notifications.
