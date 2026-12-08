# BMTech Website Concepts — Tasks

Status: DRAFT, awaiting approval. Specs: `SPEC.md` (§), decisions: `DECISIONS.md`.
Every slice: architect plans, quality-engineer tests, frontend-dev builds, quality-engineer reviews, the user approves before commit. Roles: **A** architect, **F** frontend-dev, **Q** quality-engineer, **M** main agent. Common done criteria for every slice: lint, typecheck, unit and e2e pass, network guard and import-boundary lint pass, Lighthouse CI passes at the current thresholds, no serious axe violations on touched routes, review findings shown and approved, docs updated if behavior changed.

Slice map: 1–2 foundation · 3–6 shared core · 7–14 Blueprint · 15–22 Control Room · 23 handoff.

## Slice 1 — Skeleton that runs locally
- **Status:** done (approved and committed 2026-12-07).
- **Depends:** none. **Agents:** M, A, F, Q.
- **Goal:** `/`, `/blueprint` and `/control-room` render placeholder pages from a working app, built and served locally and in CI.
- **Context:** SPEC §5, §10; DECISIONS stack, hosting, agents, quality in CI. The existing site in `projects/company-platforms/website` is not touched.
- **Acceptance:** `npm run dev` and `npm run build` (static export) work, including when built with a non-empty `basePath`; strict TS, ESLint (with the concept import-boundary rule), Prettier, Vitest, Playwright configured with one smoke test per route, one run under the sub-path, and a network guard that fails on non-same-origin requests; Lighthouse CI configured with loose thresholds on all routes; CI workflow runs all checks; agent definitions are created; README documents commands.
- **Parallel, non-blocking:** skills are inspected and approved by the user (DECISIONS).
- **Out of scope:** real UI, tokens, content, any feature, any deploy.

## Slice 2 — Preview deploy
- **Status:** done (approved 2026-12-07; review skipped at the user's request; preview at `https://feature-bmtech-website.bmtech-ce1.pages.dev`).
- **Depends:** 1, and the user's Cloudflare account, Pages project and API token stored as GitHub secrets (DECISIONS, Hosting and deployment). **Agents:** M, A.
- **Goal:** every branch gets a reachable preview URL.
- **Context:** DECISIONS hosting and deployment.
- **Acceptance:** the user approves the deploy workflow; a deploy job uploads the built `out/` with `wrangler pages deploy`, using only GitHub secrets for credentials and with minimal permissions; each deployed branch gets a public, unlisted, `noindex` preview URL (Access dropped, see DECISIONS); the Slice 1 routes load on it; the Playwright smoke tests run against the preview through a documented option (for example a `PREVIEW_URL` environment variable) without committing any secret; production is not deployed; the existing GitHub Pages workflow is untouched; README documents the host and the one-time account setup.
- **Out of scope:** production launch.

## Slice 3 — Core content and schemas
- **Status:** done (approved and committed 2026-12-07).
- **Depends:** 1. **Agents:** A, F, Q.
- **Goal:** typed illustrative content that both concepts consume.
- **Context:** SPEC §6a content volume, §8; DECISIONS architecture.
- **Acceptance:** schemas and content at the SPEC §6a volumes (12 agents, 6 industries, 4 case studies, 6 articles, 5 method steps); every case study, article and credential labelled illustrative; unit tests validate every item against its schema, unique ids, and that every cross-reference (agent to industry and function, article tags) resolves; no invented client names, logos or testimonials.
- **Out of scope:** logic, styling or pages.

## Slice 4 — Core engines: ROI, scoring, scheduler
- **Status:** done (approved and committed 2026-12-08; review in `docs/reviews/review-slice-4.md`).
- **Depends:** 1. **Agents:** A, F, Q.
- **Goal:** tested pure logic for the three calculators.
- **Context:** SPEC §6a, §6b.
- **Acceptance:** ROI engine implements the SPEC §6a formulas with worked-example fixtures, `null` payback and ROI cases, and rejection of non-finite, negative or out-of-range input with no NaN or Infinity output; assessment scoring matches the §6a rubric on fixtures covering each band, tie-breaking and unanswered questions; scheduler generates slots from an injectable clock and matches fixtures, including weekend rollover and the unavailable-slot rule.
- **Out of scope:** UI, persistence.

## Slice 5 — Core simulation, store and badge
- **Status:** done (approved and committed 2026-12-08; review in `docs/reviews/review-slice-5.md`).
- **Depends:** 3. **Agents:** A, F, Q.
- **Goal:** deterministic simulated runs, safe persistence, and the shared simulated label.
- **Context:** SPEC §6a–§6b, §7, §8.
- **Acceptance:** simulated-agent engine returns identical output for identical input and covers every agent in content; typed versioned `localStorage` store with namespaced keys per concept, a clear-all function, and tested fallback to in-memory state when storage is unavailable, full, corrupt or from an older version; `SimulatedBadge` primitive, unstyled and concept-neutral.
- **Out of scope:** concept styling or pages.

## Slice 6 — Core flow harness
- **Status:** done (approved 2026-12-08, not yet committed; review in `docs/reviews/review-slice-6.md`).
- **Depends:** 4, 5. **Agents:** F, Q.
- **Goal:** the revenue path (journeys 3–4) works end to end on an unstyled, dev-only route before either concept exists.
- **Context:** SPEC §3, §6b; DECISIONS architecture.
- **Acceptance:** a dev-only route runs ROI, intake, assessment, scheduling, reload resume and clear-my-data using only `core/`; a Playwright test completes it; the route is absent from the production export, verified by test.
- **Out of scope:** styling, concept UI.

## Slice 7 — Blueprint shell and systems map
- **Status:** done (approved and committed 2026-12-08; review in `docs/reviews/review-slice-7.md`).
- **Depends:** 5. **Agents:** A, F, Q.
- **Goal:** Blueprint identity, left-rail nav, 404 page, and the home page with the value proposition and interactive systems map.
- **Context:** SPEC §4–§6, §6b.
- **Acceptance:** Blueprint tokens and type; rail nav works on mobile as a drawer; map is keyboard operable and department selection reveals agents; Blueprint 404 page; responsive at 360px and desktop; reduced motion honored.
- **Out of scope:** other Blueprint pages.

## Slice 8 — Blueprint catalog and industries
- **Status:** done, awaiting approval (2026-12-08, not committed; review in `docs/reviews/review-slice-8.md`).
- **Depends:** 7. **Agents:** F, Q.
- **Goal:** browse agents by function and by industry, with a simulated demo per agent.
- **Acceptance:** list, filter and detail views, with a no-results state; detail routes pre-rendered; simulated run is deterministic and badged; Playwright covers journey 1 and the run step of journey 2.
- **Out of scope:** case studies, assessment.

## Slice 9 — Blueprint method and work
- **Depends:** 8. **Agents:** F, Q.
- **Goal:** methodology document and case studies with credibility and technical-authority content.
- **Acceptance:** every case study and credential labelled illustrative; no invented client names or logos; a test asserts the labels; Playwright completes journey 2 end to end (run an agent, read a case study, check credibility).
- **Out of scope:** insights.

## Slice 10 — Blueprint insights
- **Depends:** 7. **Agents:** F, Q.
- **Goal:** searchable, tag-filterable insights center with article pages.
- **Acceptance:** search and filter work from the keyboard, with a no-results state; article pages pre-rendered from typed content; Playwright covers journey 5.
- **Out of scope:** authoring tools.

## Slice 11 — Blueprint assess: ROI calculator
- **Depends:** 7, 4, 5. **Agents:** F, Q.
- **Goal:** the ROI calculator with editable assumptions and the formula shown.
- **Acceptance:** results match the SPEC §6a fixtures; every intermediate value is shown; invalid input shows inline messages; values persist across reload; keyboard operable; journey 3 passes on desktop and mobile.
- **Out of scope:** intake, scheduling.

## Slice 12 — Blueprint assess: intake and assessment
- **Depends:** 11. **Agents:** F, Q.
- **Goal:** multi-step intake and the assessment result.
- **Acceptance:** answers persist and resume after reload; unanswered questions block submission; result matches the SPEC §6a fixtures for each band; storage-unavailable notice appears and the flow still completes in memory.
- **Out of scope:** scheduling.

## Slice 13 — Blueprint assess: scheduler and full flow
- **Depends:** 12. **Agents:** A, F, Q.
- **Goal:** simulated scheduling and the complete guided flow.
- **Acceptance:** slots follow the SPEC §6a rules with an injected clock in tests; scheduler confirms on screen and nothing leaves the device; clear-my-data resets the whole flow and both concepts' keys; journeys 3–4 pass on desktop and mobile; keyboard-only completion of journey 4.
- **Out of scope:** any submission off the device.

## Slice 14 — Blueprint quality gate
- **Depends:** 8–13. **Agents:** Q, M.
- **Goal:** independent verification of the whole concept.
- **Acceptance:** one Playwright test per objective proves all ten reachable within 3 interactions; Lighthouse mobile ≥ 90 performance and ≥ 95 accessibility on every Blueprint route, with thresholds raised to final values; responsive screenshots at 360, 768 and 1280; security review (no outbound requests, no unsafe HTML); defects fixed or logged.
- **Out of scope:** new features.

## Slice 15 — Control Room shell and fleet dashboard
- **Depends:** 5. **Agents:** A, F, Q.
- **Goal:** Control Room identity, status bar, Cmd/Ctrl+K palette, 404 page and the home fleet dashboard with value proposition.
- **Context:** SPEC §4–§6, §6b.
- **Acceptance:** palette opens by Cmd+K on macOS, Ctrl+K elsewhere, and by button, navigates all routes, and traps and restores focus; simulated fleet activity is badged and pauses under reduced motion; Control Room 404 page; the import-boundary rule passes, so no visual or token imports from Blueprint.
- **Out of scope:** other Control Room pages.

## Slice 16 — Control Room agents
- **Depends:** 15. **Agents:** F, Q.
- **Goal:** agent catalog with industry filter and a per-agent run console.
- **Acceptance:** console streams scripted output deterministically, badged; no-results state; detail routes pre-rendered; Playwright covers journey 1 and the run step of journey 2.

## Slice 17 — Control Room missions and protocol
- **Depends:** 16. **Agents:** F, Q.
- **Goal:** case studies as mission logs and methodology as a pipeline.
- **Acceptance:** illustrative labels asserted by tests; pipeline is keyboard navigable; Playwright completes journey 2 end to end.

## Slice 18 — Control Room intel
- **Depends:** 15. **Agents:** F, Q.
- **Goal:** insights and technical-authority content.
- **Acceptance:** search and filter work from the keyboard, with a no-results state; article views pre-rendered from typed content; Playwright covers journey 5.

## Slice 19 — Control Room deploy: ROI
- **Depends:** 15, 4, 5. **Agents:** F, Q.
- **Goal:** the ROI calculator framed as a deployment sizing step.
- **Acceptance:** same behavioral criteria as Slice 11, using core logic only, with no duplicated business logic.

## Slice 20 — Control Room deploy: intake and assessment
- **Depends:** 19. **Agents:** F, Q.
- **Goal:** intake and assessment framed as a deployment request.
- **Acceptance:** same behavioral criteria as Slice 12, using core logic only.

## Slice 21 — Control Room deploy: scheduler and full flow
- **Depends:** 20. **Agents:** A, F, Q.
- **Goal:** simulated scheduling and the complete deployment-request flow.
- **Acceptance:** same behavioral criteria as Slice 13, using core logic only.

## Slice 22 — Control Room quality gate
- **Depends:** 16–21. **Agents:** Q, M.
- **Acceptance:** same as Slice 14, for Control Room.

## Slice 23 — Chooser, cross-concept review and handoff
- **Depends:** 14, 22. **Agents:** F, Q, M.
- **Goal:** polished `/` chooser, final comparison of the two concepts and synchronized docs.
- **Acceptance:** all SPEC §11 criteria verified and reported, including the screenshot-difference check; the identities confirmed distinct by side-by-side review; SPEC, DECISIONS and TASKS match the built result; open issues listed.
- **Out of scope:** production launch, real integrations.
