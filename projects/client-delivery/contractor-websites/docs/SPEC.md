# Contractor Website Showcase: Specification

Status: draft for approval · Owner: BMTech · Data classification: internal; all content fictional.

## 1. Audience and purpose

A local sales demo for one general-contractor prospect who hasn't yet chosen between a **personal portfolio** and a **company website**. Their current site is a brochure: a project portfolio, client logos and a simple contact form. Every demo site must beat it with **working interactive features**, not looks alone. The presenter (BMTech) drives the demo on their own laptop from a local production build (`next build && next start`). Internet is available at the meeting; it's used only for map tiles.

Every company, person, project, review and number in the app is fictional, and the shared components label them as such (§8).

## 2. Routes

One Next.js app (App Router, TypeScript, Tailwind CSS v4). There are six top-level routes; the subpages exist only where a feature needs the room.

| Route | Site | Subpages |
|---|---|---|
| `/` | Showcase | none |
| `/vance` | 1 Teodor Vance, Builder | `/vance/book` |
| `/halvorsen` | 2 Halvorsen Pierce Construction | `/halvorsen/projects`, `/halvorsen/case-studies/[slug]` (2), `/halvorsen/rfp`, `/halvorsen/subcontractors` |
| `/marrow` | 3 Atelier Marrow Renovation | `/marrow/estimate`, `/marrow/consult` |
| `/brightframe` | 4 BrightFrame Build | `/brightframe/estimate`, `/brightframe/outbox` |
| `/cinderwell` | 5 Cinderwell Contracting | `/cinderwell/login`, `/cinderwell/portal`, `/cinderwell/portal/files`, `/cinderwell/portal/change-orders`, `/cinderwell/portal/invoices` |

Simulation API: `/api/sim/*`. The route handlers are stateless (§7).

## 3. Brands and page structures

All five names passed a web collision check on 2026-11-30. "Ironline" and "Daniel Reyes" were replaced because of real-world matches.

### 3.0 Showcase (`/`)
A simple gallery. The header reads "Contractor website demos · BMTech". Below it are five cards in build order. Each card is rendered **inside that site's theme** (`data-theme`), so it previews the site's palette and typography. It shows the brand name, a type tag ("Personal portfolio" or "Company website"), the style name, three headline features and an "Open demo" link. The footer carries the fictional-content notice. There's no comparison table and no tour.

### 3.1 Teodor Vance, Builder (bold builder, industrial yellow/black)
Tone: first person, direct, confident. Imagery: bold, framed real project photos on a dark ground; yellow bands and hazard stripes. Design reference: `designs/one.png` (layout and style only; none of its brand or copy).
- **Home** (`/vance`): hero (eyebrow, two-line headline, one-line positioning, Book + Download CTAs, three stats) · bio with portrait · career timeline · filterable project portfolio · certifications · testimonials and references ("contact details on request") · "Download portfolio (PDF)" · booking CTA band.
- **Book** (`/vance/book`): consultation booking calendar.

### 3.2 Halvorsen Pierce Construction (editorial corporate)
Tone: institutional, quantified ("2.4M sq ft delivered"). Look (restyled in Slice 2b after `designs/two.png`): light ivory ground, large serif headline over a full-bleed photo, ink square buttons. Imagery: bright, daylit institutional interiors and architecture.
- **Home**: cinematic hero (a full-bleed photo with a slow CSS zoom and staged headline reveal) · stats band · services · featured projects · client testimonials · CTAs to RFP and subcontractor registration.
- **Projects**: filterable portfolio (sector, borough, year, value band) with an **interactive NYC map**. Map pins and grid cards stay in sync with the active filters, and a list fallback shows if tiles fail.
- **Case study** ×2: challenge, approach, outcome metrics (no photo gallery; removed in Slice 2b by user request).
- **RFP**: multi-section form; file names listed, not uploaded.
- **Subcontractors**: registration form (trade, licenses, insurance, union status, capacity).

### 3.3 Atelier Marrow Renovation (architectural modern)
Tone: clear, confident, corporate. Look after `designs/three.png` (layout and style only): full-bleed blue-tinted hero photo, a solid blue headline panel overlapping the photo's bottom edge, white ground. Imagery: kitchens, baths and architecture; landscape hero.
- **Home**: hero (full-bleed tinted photo + overlapping accent panel) · **before-and-after slider** (2 pairs) · gallery with tabs for Kitchens, Bathrooms and Inspiration, plus a lightbox · reviews · CTAs.
- **Estimate**: **renovation cost estimator** (room type × size × finish tier × options) giving a low–high range with line items. "Book a consultation with this estimate" carries the result over to Consult.
- **Consult**: consultation calendar plus an inquiry form with photo uploads (in-browser previews).

### 3.4 BrightFrame Build (modern, technology-driven)
Tone: friendly and fast ("Estimate in 2 minutes"). Imagery: bright, modern interiors; UI-forward.
- **All pages**: floating **AI receptionist** chat; EN/ES language toggle.
- **Home**: hero · how it works (3 steps) · services · trust strip · receptionist teaser.
- **Estimate**: **intelligent estimate request** in steps: project → budget/timeline → location → uploads → contact. It then runs **lead qualification**, showing the score, a breakdown and reason chips, followed by the tier's next step (§7.3), which may include inline **appointment booking**.
- **Outbox**: simulated **email/SMS follow-up** timeline generated by the user's actions.

### 3.5 Cinderwell Contracting (industrial bold)
Tone: direct, no-nonsense, schedule-obsessed. Imagery: active job sites, high-vis, concrete.
- **Home**: hero · services · "Your project, in your pocket" portal pitch · CTA to the client login.
- **Login**: demo login card with the credentials shown and a "Fill demo login" button.
- **Portal** (guarded): layout with a notifications bell and a "Reset demo" button.
  - Dashboard: **progress dashboard** (overall %, budget used, days to completion) · milestone tracker · calendar of upcoming site events.
  - Files: tabs for site photos (dated gallery) and documents (list plus a download of the sample PDF).
  - Change orders: list and detail; Approve/Reject with a comment changes the status, budget and notifications.
  - Invoices: table with status (paid, due, overdue) and totals; "Pay" is disabled and marked Simulated.

## 4. Features and scope

Protected (must work end to end): **booking calendar** (1, 3, 4), **filterable portfolio** (1, 2), **before-and-after slider** (3), **intelligent inquiry** (4).
High priority: **cost estimator** (3), **progress dashboard** (5), **project map** (2), **AI receptionist** (4), **lead qualification** (4).

Accepted simplifications:
- 1: the portfolio PDF is one pre-made static file (generated once from a print route by script); references are three cards.
- 2: the cinematic hero is photo plus CSS motion, with no video; two case studies; forms list file names only.
- 3: the kitchen, bathroom and inspiration galleries are one gallery component with tabs; uploads are in-browser previews only.
- 4: the receptionist is scripted (no LLM); EN/ES only, on site 4 only; email/SMS goes to a simulated outbox.
- 5: one demo project and one user; payment is disabled; notifications are in-app only; state lives in localStorage with Reset.

## 5. User journeys (demo script)

1. **Showcase → Vance**: filter the portfolio to "Kitchens" → open a project → download the PDF → book Thu 10:00 → see the simulated confirmation.
2. **Halvorsen**: watch the hero → Projects → filter to Brooklyn + Healthcare → click a map pin, which highlights its card → open a case study → submit an RFP.
3. **Marrow**: drag the before-and-after slider → browse the Bathrooms tab → estimate a 120 sq ft primary bath on the Premium tier → book a consultation with the estimate attached → add two photos → submit.
4. **BrightFrame**: ask the receptionist "¿Cuánto cuesta una cocina?" in ES → answered in Spanish → start an estimate → $80k+ budget, within 3 months, an in-area ZIP → Hot lead with score 85 → book a slot → see the SMS and email in the outbox.
5. **Cinderwell**: open `/cinderwell/portal` directly → redirected to login → fill the demo login → dashboard at 62% → approve CO-004 → budget and notification update → view invoices → Reset demo.

## 6. Shared vs site-specific

- **Shared** (`src/components/shared/`, styled only through token utilities): `ThemeRoot` (`data-theme` + font variables), `DemoBanner`, `SimulatedBadge`, `SimulatedNotice`, `FictionalNotice`, `ResetDemoButton`, `BookingCalendar`, `FilterableGrid`, `ProjectMap`, `BeforeAfterSlider`, `Gallery` (tabs + lightbox), `Testimonials`, `InquiryForm` + `LeadScoreCard`, `CostEstimator`, `UploadPreview`, `ChatWidget`, `OutboxLog`.
- **Site-owned** (`src/app/<site>/_components/`): Header, Hero, Footer, section composition, copy, imagery, icon choice. No site imports another site's `_components`.
- **Tokens** (one file per site in `src/styles/themes/<site>.css`, each scoped to `[data-theme=…]` and imported by `src/styles/themes.css`; exposed through Tailwind `@theme inline`): `--bg --surface --fg --muted --border --accent --accent-fg --danger --success --font-display --font-body --radius --shadow --motion-ms`.
- **Distinctness rules**: each site has its own font pair, accent hue, radius and density:

| Theme | Display / body font | Accent | Radius | Feel |
|---|---|---|---|---|
| vance | Oswald / Public Sans | hazard yellow on warm black | 0 | full-bleed yellow bands, hazard-stripe dividers, yellow hard-offset shadows, roomy spacing |
| halvorsen | Playfair Display / Hanken Grotesk | ink on ivory | 0 | hairline rules, square ink buttons, denser corporate spacing |
| marrow | Poppins / Open Sans | deep blue `#22418b` on white | 0 | full-bleed blue-tinted hero with an overlapping solid-blue headline panel, square blue buttons, crisp corporate spacing; never ivory/serif/ink (Halvorsen) or rounded/gradient/violet-cyan (BrightFrame) |
| brightframe | Space Grotesk / Inter | electric violet + cyan | 16px | soft cards, gradients; its cyan must stay clearly cyan, distinct from Marrow's blue |
| cinderwell | Barlow Condensed / Barlow | safety orange on charcoal | 4px | dense, heavy borders, caps; accent used sparingly (no full-bleed accent bands, no hazard stripes) |

Fonts come through `next/font/google`, which self-hosts them at build time. Each site's pair lives in `src/styles/fonts/<site>.ts` and only its layout imports it, so a site preloads only its own fonts (`experimental.cssChunking` in `next.config.ts` keeps the font CSS in per-site chunks); only the showcase imports all five via `src/styles/fonts/index.ts`.

## 7. Simulations and data

Seed data is JSON in `src/data/<site>/`, typed in `src/lib/types.ts` and validated at load. Route handlers under `/api/sim/*` are **pure functions of request + seed data**: no writes, deterministic for fixed inputs, and every response includes `simulated: true`. The browser keeps results in localStorage under `demo:<site>:*`; `ResetDemoButton` clears that site's keys.

### 7.1 Core data shapes (abridged)
```ts
Project      { id, site, title, slug, category, sector?, borough?, year, valueBand?, sqft?, lat?, lng?, images: ImageRef[], summary }
ImageRef     { src, alt, credit }            // credit → public/images/CREDITS.md
Testimonial  { id, author, role, company?, quote, rating? }
Availability { timezone, weekly: {day, start, end}[], slotMinutes, blackoutDates[] }
EstimateRates{ roomTypes: {id, label, basePerSqft}[], tiers: {id, label, multiplier}[], options: {id, label, flat, appliesTo: string[]}[], sqft: {min, max, default} }
EstimateInput{ roomType, sqft, tier, options: string[] }
EstimateResult{ input, lineItems: {id, label, amount}[], subtotal, low, high, currency: 'USD' }
LeadInput    { budgetBand, timeline, projectType, zip, isDecisionMaker }
PortalProject{ id, name, progressPct, budget, spent, startDate, endDate, milestones: Milestone[], events: CalEvent[] }
ChangeOrder  { id, title, amount, reason, status: 'pending'|'approved'|'rejected', comment? }
Invoice      { id, number, amount, issued, due, status: 'paid'|'due'|'overdue' }
Notification { id, ts, kind, text, read }
OutboxMsg    { id, channel: 'email'|'sms', to, subject?, body, scheduledFor, trigger }
```
Map coordinates sit at neighborhood level (not real addresses); every project is fictional.

### 7.2 Simulation endpoints and behavior
| Endpoint | Behavior | Label |
|---|---|---|
| `GET /api/sim/availability?site=&from=` | Slots from the weekly hours minus blackouts; the client hides slots already booked in localStorage | badge on the calendar; confirmation notice |
| `POST /api/sim/estimate` | rate × sqft × tier + options → `{simulated, input, lineItems, subtotal, low, high, currency}` (±12% range, rounded to $100; 400 on invalid input; `no-store`) | "Estimate is illustrative" + badge |
| `POST /api/sim/lead-score` | Scoring per §7.3 → `{score, tier, breakdown, reasons}` | badge on the score card |
| `POST /api/sim/receptionist` | Intent match (EN/ES keywords) → `{reply, quickReplies, action?}`; 600 ms typing delay on the client | badge in the chat header |
| `POST /api/sim/followups` | Turns tier and booking into `OutboxMsg[]` | "Simulated outbox: nothing was sent" |
| `POST /api/sim/login`, `POST /api/sim/logout` | Checks the constant demo credentials and sets or clears the `cw_demo` cookie; a Next request guard redirects `/cinderwell/portal/*` without the cookie | "Simulated login: no real accounts" |
| Uploads | Client-only `URL.createObjectURL` previews; nothing leaves the browser | badge on the dropzone |
| Invoices / change orders | Status changes in localStorage; Pay disabled | badge on the table; tooltip on Pay |

### 7.3 Lead qualification (0–100)
Budget band 0–30 · timeline 0–25 (under 3 months scores highest) · project-type fit 0–20 · ZIP in the service area 0–15 · decision-maker 0–10.
**Hot ≥ 70** → offer a slot now, plus an SMS confirmation in the outbox · **Warm 40–69** → estimate range, plus an email · **Nurture < 40** → three-email drip scheduled.
The receptionist feeds the same scorer when a user starts an estimate from chat.

## 8. Guardrails rendered by structure

- `DemoBanner` is rendered by **each site's `layout.tsx`** and by the showcase. It reads "Fictional company · BMTech demo · Back to showcase" and carries a `ResetDemoButton` for that site. Pages can't opt out.
- `SimulatedBadge` is built into every simulated shared component; it isn't a prop a page can drop.
- Every simulated submit resolves through `SimulatedNotice`: "Simulated: nothing was sent or stored outside this browser."
- Playwright asserts the banner on every route and the badge on every simulated widget.

## 9. Acceptance bar (every slice)

`npm run typecheck`, `npm run lint` and `npm run build` pass. Playwright E2E runs against the production build on Desktop Chrome and one mobile viewport (Pixel 7). An axe scan finds no serious or critical violations on the slice's routes. Label assertions pass and there are no console errors. Desktop and mobile screenshots are captured for visual review. The reviewer has no open BLOCKING findings and the user has given the go-ahead before commit.

## 10. Non-goals

Deployment or hosting · real authentication, accounts or sessions · real payments · real email, SMS or push · LLM or any paid API, API keys · database, CMS or file storage · server persistence of submissions · virtual tours, 3D, video · multilingual beyond EN/ES on BrightFrame · dark mode · analytics, SEO work beyond titles and meta · browsers other than Chromium · offline map tiles · the prospect's real name, logos, photos or data · pixel-perfect visual regression.

## 11. Why a main agent plus subagents (not a single agent)

- **Review independence:** a reviewer running in a separate context, with read-only tools, judges the diff without being anchored on the builder's reasoning. A single agent reviewing its own work misses exactly the shortcuts it took.
- **Enforced boundaries:** tool restrictions make "architect never edits", "tester touches only tests" and "reviewer only reads plus `git diff`" structural, not promises.
- **Context hygiene:** builders keep file dumps and build logs out of the main context, so the orchestrator stays focused on gates, cycle counts and your approvals across six slices.
- **Cost:** about 2–4× the tokens of a single agent per slice (planning and review on Opus, building and testing on Sonnet). It stays bounded through Sonnet for the volume work, a **two test-fix cycle cap**, one review pass per slice and sequential (not parallel) slices. For a one-off demo, a single agent would be cheaper. The split pays off because this is client-facing work where a missing "simulated" label or a broken must-have is the real risk.
