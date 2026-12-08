# BMTech Website Concepts — Specification

Status: DRAFT, awaiting approval. Nothing is implemented.

## 1. Overview and objectives
Two distinct, interactive prototypes of the BMTech site (agentic AI consulting and engineering). Each is a sales engine, technical showcase, credibility builder and acquisition platform. Both must cover all ten objectives: (1) value proposition, (2) agent catalog, (3) interactive demos, (4) industry solutions, (5) case studies, (6) ROI calculator, (7) methodology, (8) technical authority, (9) insights center, (10) intake, scheduling and assessments.

## 2. Audience
Prospective business clients visiting for the first time: operations leaders, department sponsors and technical gatekeepers evaluating an AI consultancy.

## 3. Core user journeys
1. **Understand → Qualify:** land, grasp the value proposition, browse the catalog by function or industry.
2. **Try → Believe:** run a simulated agent, read an illustrative case study, check technical credibility.
3. **Quantify:** use the ROI calculator with their own numbers.
4. **Engage:** complete the intake and assessment, get a result, pick a simulated consultation slot.
5. **Learn:** read insights and the methodology before committing.

## 4. The two concepts
Both are distinct from the existing Proof Ledger (evidence-first), Live Lab (demo-first) and Guided Advisor (conversation-first).
- **Blueprint** — editorial, light, paper-and-ink, serif-led typography. Left-rail table-of-contents navigation. Centerpiece: an interactive systems map where choosing a department reveals agents placed on it. Reads like an engineering document.
- **Control Room** — dark, dense, app-like console with a monospace accent. Top status bar plus Cmd+K command palette. Centerpiece: a live-looking agent fleet dashboard and a per-agent "run" console. Reads like operating software.

## 5. Routes
`/` chooser linking to both.
- Blueprint: `/blueprint` (value prop, systems map), `/catalog` (agents + industries), `/method`, `/work` (case studies, credibility), `/insights`, `/assess` (ROI, intake, assessment, scheduling), all under `/blueprint/`.
- Control Room: `/control-room` (fleet dashboard), `/agents` (catalog, industry filter, run console), `/missions` (case studies), `/protocol` (methodology), `/intel` (insights, authority), `/deploy` (ROI, intake, assessment, scheduling), all under `/control-room/`.

## 6. Functional requirements
- Interactive systems map (Blueprint) and fleet dashboard with run console (Control Room).
- Simulated agent runs, scripted and deterministic, for catalog entries.
- ROI calculator with transparent, editable assumptions and a shown formula.
- Multi-step intake and scripted assessment producing a readiness score and recommendations.
- Simulated scheduler: choose a slot and receive an on-screen confirmation.
- Insights listing with search and tag filtering.
- Keyboard-operable navigation, including the command palette.
- Responsive from 360px to desktop; respects `prefers-reduced-motion`.

## 6a. Core behavior definitions
All values below are proposals for approval; changing them changes the fixtures in tests.

**Content volume (shared by both concepts):** 12 agents across 6 business functions, 6 industries, 4 case studies, 6 articles using at least 4 tags, 5 methodology steps, 3 illustrative credentials (generic placeholders, no real certifications claimed).

**ROI calculator.** Inputs, all editable, with labelled illustrative defaults: `people` (doing the task), `hoursPerWeek` (per person), `hourlyCost` (loaded), `automationShare` (0–100%), `implementationCost` (one-time), `monthlyRunCost`.
- `annualHoursSaved = people × hoursPerWeek × 52 × (automationShare ÷ 100)`, with `automationShare` entered as a percent
- `annualSavings = annualHoursSaved × hourlyCost`
- `annualRunCost = monthlyRunCost × 12`
- `netAnnualBenefit = annualSavings − annualRunCost`
- `paybackMonths = implementationCost ÷ (netAnnualBenefit ÷ 12)`, or `null` ("no payback") when `netAnnualBenefit ≤ 0`
- `firstYearROI% = (netAnnualBenefit − implementationCost) ÷ implementationCost × 100`, or `null` when `implementationCost = 0`
- `automationShare` is entered as a percent (0–100) and divided by 100 inside the engine.
- Defaults: people 5, hoursPerWeek 6, hourlyCost 45, automationShare 40, implementationCost 15000, monthlyRunCost 300.
- Validation: values must be finite and ≥ 0. A negative `automationShare` is rejected; above 100 it is clamped to 100 and listed in `clamped`. Every other out-of-range value is rejected with an inline message. Maximums: people 10,000; hoursPerWeek 80; hourlyCost 1,000; implementationCost 10,000,000; monthlyRunCost 1,000,000. Output is never NaN or Infinity. `paybackMonths` is `null` when net ≤ 0, and 0 when `implementationCost` = 0 with net > 0. The formula and every intermediate value are shown on screen.

**Assessment.** 10 questions, 4 answers each scored 0–3, grouped into 5 dimensions with 2 questions each: process clarity, data readiness, systems and integration, team and sponsor readiness, risk and governance. `score = round(sum ÷ 30 × 100)`. Bands: 0–39 Foundations, 40–69 Emerging, 70–100 Ready. The result shows the score, the band, per-dimension scores, and recommendations drawn from the two lowest dimensions (ties broken by dimension order) plus up to 3 suggested catalog agents for the band, picked in catalog order (the first agents whose readiness bands include the band). Unanswered questions block submission. Bad user input is reported as a `Result` error; a malformed question set or an invalid scheduler clock is a programming error and throws.

**Scheduler.** Slots are generated from an injectable clock: the next 10 weekdays starting tomorrow, with wall-clock times 10:00, 13:00 and 15:30 and no time-zone conversion (shown as "local time, simulated"). Every 4th slot, by index, is unavailable (indexes 3, 7, 11, …). Weekdays are stepped from the local calendar date of the clock; holidays are ignored. Tests inject a fixed date; production uses the real date. Selecting a slot produces an on-screen confirmation with a generated reference code: `SIM-` plus 6 Crockford base32 characters from a 32-bit FNV-1a hash of the slot id plus an optional salt, so it is deterministic and uses no randomness. Nothing is sent anywhere. The hash and Crockford encoding live in `src/core/hash.ts`, shared with the simulation engine.

**Simulated run.** `simulateAgentRun(agent, seed = "")` is pure: no timers, randomness or clock. It returns the agent's `scriptedSteps` in order, each with an integer `durationMs` from 400 to 1600 derived from the hash of the agent id, seed and step index, plus `totalMs` (their sum) and a `runId` of `RUN-` plus 6 Crockford base32 characters from a 32-bit FNV-1a hash of the agent id and seed. Identical input gives identical output. `simulateRun(agents, agentId, seed)` returns a `Result` with the error `"unknown-agent"` for an id not in the list. An agent with no scripted steps is a programming error and throws. Durations are for display pacing only; the UI owns timing and animation. No result text is invented beyond the scripted steps.

**Store.** One typed store per named slice (for example ROI values, intake answers, chosen slot), created with `createStore({ concept, name, defaults, validate })`. Key: `bmtech:<concept>:<name>`, where concept is `blueprint` or `control-room`. The stored value is the JSON envelope `{ v, data }`, with `STORE_VERSION = 1` and no migrations at v1. Data failing the injected `validate` guard is corrupt. Storage access is lazy and wrapped in try/catch, so the store never throws. It falls back to in-memory state, keeping the data, with a reason: `unavailable` (no storage or access throws), `full` (quota error on write), `corrupt` (bad JSON, wrong envelope shape or failed validation) or `version` (older `v`). After a fallback caused by a failure, `status().showNotice` is true until `dismissNotice()`; the dismissal is held in memory only and does not persist. In memory mode the store does not write to storage, so a corrupt or older-version key is left untouched until `clearAll`. With no `window` (prerender) the store runs in memory mode with no reason and no notice, so the first render shows defaults and avoids a hydration mismatch. `clearAll()` removes every key with either concept's prefix and no others, resets live stores to their defaults, notifies subscribers, re-probes storage so stores return to persistent mode, and reports `{ clearedConcepts, removedKeys }`. `clearAll` continues past a key whose removal fails and never throws; `removedKeys` counts only real removals and `clearedConcepts` lists only concepts with at least one successful removal. Any "clear my data" control must call `clearAll`. `get`, `status` and `subscribe` are shaped for `useSyncExternalStore` and return stable references between changes; `getServerSnapshot()` (the defaults) and `getServerStatus()` (memory mode, no reason, no notice) supply the stable server snapshots. `dismissNotice()` does nothing (no new snapshot, no notification) when no notice is showing or it is already dismissed. `dispose()` removes a store from the live registry and drops its listeners; it is idempotent.

**Intake.** Four fields, all native selects with no free text: industry (an industry id), function (a business function id), team size (`1-10`, `11-50`, `51-200`, `200+`) and goal (one of four fixed goals). Each may be empty while editing; `validateIntake` returns an error listing the missing fields in that order, and the flow does not advance until none are missing.

**Flow state.** The revenue path has six steps in order: `roi`, `intake`, `assessment`, `result`, `schedule`, `confirmed`. `createFlowStores(concept, prefix)` provides five stores (`step`, `roi`, `intake`, `answers`, `slot`), each validated on load; corrupt values fall back to defaults. The chosen slot is stored as `{ slotId, referenceCode }` and is restored only if `restoreSlot` finds that slot still generated and available for the current clock, on both the schedule and the confirmed step. The step shown is `resolveStep(stored, progress)`: the stored step, or the earliest step whose data is missing (incomplete intake returns to `intake`, incomplete answers to `assessment`, a confirmed step without a valid slot to `schedule`), so a stored state never dead-ends. On a step change focus moves to the new step's heading and the step is announced in the polite live region; focus is not moved on first load. The storage-fallback notice appears if any of the five stores falls back to memory, and Dismiss hides it for all. "Clear my data" calls `clearAll()`, returns to `roi` with defaults and announces "Your data has been cleared." in a polite live region.

**Core flow harness.** A dev-only, unstyled page at `/dev/harness/` runs this flow using only `core/`, `content/` and `ui/`. It is built only in the dev server or with `BMTECH_HARNESS=1` (the e2e sub-path build) and is absent from the production export, which a test verifies.

**Blueprint shell (Slice 7).** `src/app/blueprint/layout.tsx` wraps every `/blueprint/*` page in `<div data-concept="blueprint">` with a skip link and the shell. Navigation is the six SPEC §5 routes (`blueprintNav`), shown as a sticky left rail (`<nav aria-label="Contents">`) at 1024px and up, and below that as a "Contents" drawer (Radix Dialog: focus trapped, Esc closes, focus returns to the trigger, a link click closes it, and the drawer closes if the viewport grows to 1024px or more). `isCurrentPath` ignores the trailing slash, matches `/blueprint` exactly only, and matches other routes by prefix, so `aria-current="page"` is set correctly under any base path. Rail links and home calls to action use `prefetch={false}` until their pages exist: `BlueprintNavItem.available` is true only for built pages (Slice 8: Catalog), and unbuilt items stay links that lead to the Blueprint 404 (Slices 9 and 10).
**Systems map (Slice 7).** `buildSystemsMap(functions, agents)` is pure: it groups agents by business function in content order and throws on an agent whose `functionId` is unknown. The map follows the WAI-ARIA tabs pattern: six department tabs, roving tabindex, ArrowLeft/ArrowRight (wrapping), Home and End with automatic activation, and a focusable tab panel listing that department's agents. The first department is selected by default so the prerendered HTML is meaningful. The map carries a **Simulated** badge and an "Illustrative" note. Transitions are CSS-only, behind `motion-safe:`, so they are 0s under `prefers-reduced-motion: reduce`.
**Blueprint tokens and type (Slice 7).** Tokens are CSS variables scoped to `[data-concept="blueprint"]` (`--bp-paper`, `-paper-raised`, `-ink`, `-ink-muted`, `-rule`, `-accent`, `-accent-ink`, `-focus`, fonts, radius, rail width, duration, ease) and bridged to Tailwind with a `bp-` prefix. Text pairs are at least 6.1:1. Fonts are self-hosted through `next/font/local`: Source Serif 4, IBM Plex Sans and IBM Plex Mono (OFL 1.1, licenses committed beside the files). Plex files are Latin-1 splits, so Blueprint copy avoids characters outside Latin-1.

**Blueprint catalog (Slice 8).** Routes: `/blueprint/catalog/` (list, filters, industries section), `/blueprint/catalog/agents/[slug]/` and `/blueprint/catalog/industries/[id]/` (industries have no slug, so the route uses `id`). Detail routes are pre-rendered with `generateStaticParams` and `dynamicParams = false`; unknown params 404. Pure logic in `src/core/catalog`: `filterAgents(agents, {functionId, industryId})` keeps content order and ANDs both filters; `parseCatalogFilter(query, functionIds, industryIds)` maps unknown or garbage values to `null`; `catalogFilterQuery` returns `""` or `?function=..&industry=..` and round-trips with the parser. Filter state lives in the URL (`?function=&industry=`); each change and Reset pushes a history entry, so Back restores the previous filter. Query values are validated against content ids and never rendered raw. Controls are native selects labelled "Function" and "Industry" ("" = all) and a "Reset filters" button; a polite live region says "N agents shown" ("1 agent shown", "0 agents shown"). The no-results state reads "No agents match <Function> and <Industry>" and Reset moves focus to the Function select. The Suspense fallback is the same filter bar (controls disabled) and count over the unfiltered agent list, so prerendered HTML contains every agent and industry and the layout does not shift on hydration. Reset does nothing to the URL when no filter is set (focus still moves to Function). The no-results panel button reads "Clear filters and show all agents" so it differs from the bar's "Reset filters". A deep link with a filter still shows the full list until hydration.
**Run demo (Slice 8).** `stepStatusAt(run, elapsedMs)` in `core/simulation` is pure and returns `{ completed, active, done }`; at the end of step i it returns `completed: i+1`, and at `totalMs` it returns `done: true` with `active: null`. Negative time clamps to 0. `AgentRunDemo` runs `simulateAgentRun(agent)` with the default seed (stable `runId`), shows an ordered step list with text status (pending, running, done), a `SimulatedBadge`, and a polite live region that announces only the start and the completion. The button reads "Run simulated demo", then "Run again". Under `prefers-reduced-motion: reduce` all steps complete at once. Timers are cleared on unmount and on re-run.

**Simulated badge.** `SimulatedBadge` (`src/ui`) renders an unstyled `<span data-simulated="">` with the text "Simulated" by default and an optional `className`. It carries no concept styling.

## 6b. Edge cases and failure behavior
- **Storage:** the store is versioned. If `localStorage` is unavailable, full, corrupt or from an older version, it falls back to in-memory state and shows a dismissible notice; it never crashes. Keys are prefixed per concept. "Clear my data" clears both concepts' keys and says so.
- **Empty states:** search or filters with no matches show an explanatory empty state with a reset action. Invalid query parameters are ignored.
- **Unknown routes:** a branded `404` page per concept, linking back to its home. Mechanism (Slice 7): a static export has one root `404.html` only, so the Blueprint 404 is built as the noindex route `/blueprint/page-not-found/` and `scripts/concept-404.mjs` copies it to `out/blueprint/404.html` after every build (`npm run build` and `scripts/build-e2e.mjs`; the script exits 1 if the source is missing). This relies on the host serving the nearest `404.html` up the directory tree. Cloudflare Pages does so (verified on the branch preview, 2026-12-08); GitHub Pages serves only the root one. `scripts/serve-static.mjs` emulates it for e2e. `/blueprint/page-not-found/` itself returns 200 with `noindex`. Unmatched URLs outside `/blueprint/` keep the root 404. In `next dev` the Blueprint 404 does not appear.
- **Shortcuts:** the command palette opens with Cmd+K on macOS and Ctrl+K elsewhere, and from a visible button.
- **Reload and deep links:** every route works when opened directly, under the host's base path, and after reload mid-flow.
- **Interrupted flow:** leaving and returning to the assess flow resumes from persisted answers; "clear my data" resets it.

## 7. Data requirements
Typed content modules (agents, industries, case studies, articles, methodology steps) at the volumes in §6a. Shared pure TS logic for ROI, assessment scoring, scheduling and simulation. User input (calculator values, intake answers, chosen slot) held in `localStorage` through one typed, versioned store, with a "clear my data" control. No server storage.

## 8. Simulated features and integrations
Everything AI is simulated: agent runs, the assessment, the fleet "live" activity and scheduling. Every simulated surface carries a visible **Simulated** badge. Case studies, articles and credentials are labelled **Illustrative example**, with no invented client names, logos, testimonials or real-world result claims. There are no real integrations.

## 9. Non-goals (assumed; the scope question was left unanswered)
Real LLM calls or any backend; auth; server-side storage or PII handling; CMS or admin UI; analytics, cookies or consent banners; multi-language; advanced SEO (sitemaps, schema markup); real booking or CRM integration; production launch.

## 10. Constraints
Next.js (App Router, static export), strict TypeScript, Tailwind, Radix. English only; evergreen browsers. Cloudflare Pages (direct upload of the built static output) with per-branch previews, $0 budget; free-plan terms and Access limits are unverified. The existing GitHub Pages site and its workflow stay untouched. The app must work when served from a sub-path (`basePath` and `assetPrefix` configurable); dynamic routes (article and agent detail) are pre-rendered with `generateStaticParams`. Fonts are self-hosted.

## 11. Acceptance criteria
- Both concepts reach all ten objectives, and each objective is reachable in at most 3 interactions (clicks, taps or key activations, not counting scrolling) from its home page, verified by a Playwright test per objective.
- The two concepts differ measurably: separate token sets, different navigation components (left rail vs top bar plus palette), a Playwright screenshot comparison of the home and one inner route per concept above an agreed difference threshold, and a lint rule that fails any import between the two concept folders.
- Journeys 1–5 pass Playwright on desktop and mobile viewports.
- ROI, assessment and scheduler behavior match the §6a fixtures, including the edge cases in §6a and §6b.
- No critical or serious axe violations on any route; keyboard-only completion of journey 4.
- Lighthouse performance ≥ 90 and accessibility ≥ 95 on every route of each concept (mobile profile, production build). Lighthouse CI runs from Slice 1 with loose thresholds that tighten as slices land.
- Every simulated feature is labelled. A Playwright test fails on any network request to a non-same-origin host.
- `lint`, `typecheck`, unit tests and e2e pass in CI, and a preview deploy exists for each branch.
