# Decisions

Status: draft for approval. Each line gives the choice and a one-line reason.

## 1. Selected approach: A

| Area | Choice | Justification |
|---|---|---|
| Theming | CSS variables per `[data-theme]`, exposed as Tailwind v4 utilities through `@theme inline` | Shared components stay theme-agnostic, and a site gets its look by setting one attribute in its layout. |
| Map | `react-leaflet` + OpenStreetMap raster tiles, loaded client-only (`ssr:false`), with a list fallback | About 40 KB, mature, attribution built in; internet is available at the meeting and the list covers tile failure. |
| Animation | CSS-only (transitions, keyframes, a small `useInView` hook), honoring `prefers-reduced-motion` | No dependency, and deterministic motion keeps Playwright stable within the two-cycle cap. |
| Rejected: B | MapLibre GL + Framer Motion | About 800 KB plus WebGL, and animation-driven test flakiness, for polish the CSS approach already gets close to. |
| Rejected: C | cva variants + static SVG map | Every shared component would know all five themes, and a flat map undersells a high-priority feature. |

## 2. Product decisions

| Decision | Justification |
|---|---|
| Brands: Teodor Vance, Halvorsen Pierce, Atelier Marrow, BrightFrame Build, Cinderwell Contracting | Sound real and passed a web collision check; Ironline and Daniel Reyes were dropped because of real matches. |
| Imagery: free Unsplash/Pexels photos, stored as WebP in `public/images/<site>/`, with `CREDITS.md` | Real photos sell the slider and galleries, and both licenses allow use without attribution. |
| Page model: long-scroll home + 2–4 feature pages per site | Each feature gets room to demo without building brochure pages that add nothing. |
| Showcase: simple gallery of five themed cards | You'll do the selling verbally; the cards themselves preview each theme. |
| Scope cuts as listed in SPEC §4 | Removes cost from secondary features while every must-have and high-priority feature stays fully working. |
| Shared behavior, site-owned layout | Keeps the five sites visually distinct while there's one calendar, one form and one test suite. |
| Stateless `/api/sim/*` + localStorage + Reset | Gives backend-dev testable, deterministic logic without a database or file writes. |
| Three label layers rendered by shared components | The guardrail can't be forgotten page by page, and one stray screenshot still carries a label. |
| Guided chat + scored lead with breakdown | Quick replies never dead-end in a demo, and the visible breakdown is what sells qualification. |
| Demo login through a cookie + Next request guard | Deep links bounce to login like a real portal, with no real authentication. |
| Standard acceptance bar (SPEC §9) | Catches mobile and labeling defects before the meeting without Lighthouse or multi-browser overhead. |
| Two-cycle cap exhausted → stop and escalate | No silent third attempt and no committed known-broken work. |
| Next request guard file: `proxy.ts` on Next 16+, `middleware.ts` on earlier versions | Follows whatever version `create-next-app` installs; confirmed at scaffold time. |
| Vance restyled to bold industrial yellow/black after `designs/one.png` (Slice 1b, user choice 2026-11-30); dark ground (option A), style name "Bold craftsman", portrait moved into About | Distinct from Cinderwell by hue, neutrals, radius, shadow colour and full-bleed yellow bands. The page is dark because the `--accent`/`--bg` ≥ 3 gate rules out yellow on light. Stripe and on-accent shadow come from `--accent`/`--accent-fg` through `color-mix` in site CSS, so there is no 15th token. A print-only light token override under `html [data-theme="vance"]` keeps the PDF on white. The token guardrail now also scans `src/app/**/*.css`. |
| Vance uses real, licensed photos instead of generated placeholders (user request, Slice 1b) | Real photos sell the demo. Each file has its source page, author and licence in `CREDITS.md`; licences must allow commercial use without permission (Unsplash, Pexels, or Commons CC0/CC BY/CC BY-SA with attribution). The portrait must not show an identifiable face, because a real person would be standing in for a fictional one. |
| Halvorsen restyled after `designs/two.png` (Slice 2b, user-approved 2026-11-30): light ivory ground, ink accent `#24221e` (no brass), Playfair Display / Hanken Grotesk, style name "Editorial corporate", hero text over the photo on a token scrim, header stays a solid bar, header link label stays "RFP" | Brass would sit too close to Marrow's bronze; ink on ivory plus hairline rules and square buttons keeps Halvorsen distinct from Marrow's greige/bronze. The scrim is built from `--bg` via `color-mix` in site CSS, so there is no 15th token. Hero photo and four project photos are user-supplied Unsplash images (Unsplash License; the hero is a residential-style interior, accepted by the user 2026-11-30, and replaces the earlier Commons atrium); the case-study galleries are cut entirely (user request 2026-11-30). The project list is cut from 12 to 4 (Kestrel Point, Meridian Hall, Queensbridge, Astor Lane) by user request, folded into 2b; SPEC 3.2 does not fix a count. |
| Marrow restyled after `designs/three.png` (Slice 3, user-approved 2026-11-30): white ground, deep blue accent `#22418b` (surface `#f1f4f9`), Poppins / Open Sans, style name "Architectural modern", header stays a solid accent bar (not overlaid on the photo), no hero slide dots, brand name unchanged | Blue on white reads as an established firm; the hue sits about 40° from BrightFrame's violet, with radius 0, no shadow and solid fills as further separation (a test requires >= 35°). The hero scrim is built from `--accent` via `color-mix` in site CSS (no 15th token). Retires the Slice 2b gate "Halvorsen bg lighter than Marrow's", replaced by a warm-vs-cool ground test. Scope cuts by user request: 2 before/after pairs (not 3) and 4 gallery photos in total (Kitchens 2, Bathrooms 1, Inspiration 1). Estimate handoff carries inputs in the URL, never amounts. Uploads: JPEG/PNG/WebP, 10 MB each, max 5, previews client-only. `src/data/marrow/projects.json` deleted. |
| `@tailwindcss/postcss` 4.3.3 (exact pin) as a devDependency, with `postcss.config.mjs` and a `process.env.TURBOPACK`-conditional `cssChunking` in `next.config.ts` (user approved keeping them after the Slice 1b review, 2026-11-30) | Added during Slice 1b so the sandbox runner could build with webpack. It was not in the Slice 1b scope and was added without asking; the user reviewed it and chose to keep it, pinned to the same exact version as the sibling Tailwind packages. **Not yet proven:** that a default Turbopack `next build` still sets `cssChunking` to graph (`process.env.TURBOPACK` set), still keeps each site's fonts in separate chunks (SPEC §6), and does not run Tailwind twice. Turbopack production builds panic on the sandbox runner, so check on a machine where they work before client use. |

## 3. Agents

The Claude Code agent files go in `.claude/agents/`. The tool lists are allowlists; path rules beyond what `tools` can express are enforced by `PreToolUse` hooks in `.claude/hooks/` (the exact frontmatter keys are confirmed against the Claude Code docs before the files are written).

| Agent | Model | Tools | Write scope | Justification |
|---|---|---|---|---|
| main (orchestrator) | session model | all | `docs/`, `CLAUDE.md`, git commits after your go-ahead | Owns gates, cycle counts and approvals; delegates the volume work. |
| architect | Opus | Read, Grep, Glob | none | Planning benefits most from the strongest model, and read-only means it can't drift into building. |
| frontend-dev | Sonnet | Read, Grep, Glob, Edit, Write, Bash | `src/app/**` (except `api/`), `src/components/**`, `src/styles/**`, `public/**` | UI volume work on a cheaper model; split from backend so failures route to one owner. |
| backend-dev | Sonnet | Read, Grep, Glob, Edit, Write, Bash | `src/app/api/**`, `src/lib/**`, `src/data/**`, `proxy.ts`/`middleware.ts`, `scripts/**` | Deterministic simulation logic and data, which is unit-testable on its own. |
| tester | Sonnet | Read, Grep, Glob, Edit, Write, Bash | `tests/**`, `fixtures/**`, `playwright.config.ts`, `vitest.config.ts` only (hook-enforced) | Writes the failing tests first and can't "fix" a failure by editing product code; reports to the owning builder instead. |
| reviewer | Opus | Read, Grep, Glob, Bash limited to `git diff`/`log`/`show`/`status` (hook-enforced) | none | An independent, read-only judge of the diff; BLOCKING vs non-blocking findings. |

**Failure routing:** the tester tags each failure `frontend` or `backend` by the owning path above; the main agent sends it to that builder.

**Gates (in `CLAUDE.md`):** the architect plan waits for your approval → tester writes failing tests from the acceptance criteria → builders implement until they pass (never editing tests) → review → the main agent shows you the BLOCKING findings → commit only after your go-ahead. A slice gets at most two test-fix cycles; when the cap is hit, the main agent stops and escalates with the failing tests, both attempts and the diagnoses.

## 4. Skill assignments

Installed with `npx skills add <repo> --skill <name>` into `.claude/skills/` and wired through each agent's `skills` field after I read every SKILL.md.

| Agent | Skill (source) | Justification |
|---|---|---|
| main | `brainstorming` (obra/superpowers) | Structures the per-slice clarification with you before the architect plans. |
| architect | `writing-plans` (obra/superpowers) | Produces bite-sized, file-level plans you can approve at the gate. |
| architect | `vercel-composition-patterns` (vercel-labs/agent-skills) | Guides the shared-component APIs (compound components, no boolean-prop sprawl). |
| frontend-dev | `frontend-design` (anthropics/skills) | Pushes each theme toward a distinctive, non-template look. |
| frontend-dev | `vercel-react-best-practices` (vercel-labs/agent-skills) | Keeps client boundaries, re-renders and bundles in check (matters for the Leaflet import). |
| backend-dev | none: `AGENTS.md` + `node_modules/next/dist/docs/` (replaces `next-best-practices`) | Vercel retired `next-best-practices` in favor of the version-matched docs bundled with Next 16.3+; user-approved 2026-11-30. |
| tester | `playwright-best-practices` (currents-dev/playwright-best-practices-skill) | Resilient locators and web-first assertions cut flakiness within the two-cycle cap; the sanity-io/sanity repo doesn't contain this skill (user-approved substitution 2026-11-30). |
| tester | `webapp-testing` (anthropics/skills), for visual spot-checks only | Its recon-then-screenshot approach, run with Node Playwright against `next start` (no Python toolchain), produces your review screenshots; Playwright Test stays the source of truth. |

All skills are pinned by commit in `skills-lock.json`; restore them with `npx skills experimental_install`.
| reviewer | `requesting-code-review` (obra/superpowers) | Gives a consistent review structure and severity grading. |
| reviewer | `web-design-guidelines` (vercel-labs/agent-skills) | Checks UI and accessibility against a known guideline set. |
| reviewer | `differential-review` (trailofbits/skills), optional | Security-minded diff review; worth having for the cookie guard and upload handling. |

## 5. Tooling

| Choice | Justification |
|---|---|
| `create-next-app` with TypeScript, Tailwind, ESLint, App Router, `src/` | Standard baseline, so agents follow documented conventions. |
| `@playwright/test` + `@axe-core/playwright`, `webServer` = build + `next start` | Tests the same production build used in the demo. |
| Vitest (node environment) for pure logic in `src/lib` | Fast unit tests for scoring, estimates, slots and validation without a browser. |
| Prettier + `eslint-config-prettier`; strict TypeScript | Formatting is mechanical, and ESLint no longer fights Prettier. |
| Pre-commit: repo-wide `.githooks/pre-commit` dispatcher (`core.hooksPath`) runs each `projects/*/*/scripts/pre-commit`; ours runs lint + typecheck | No hook-manager dependency, and the existing discord-triage-agent hook keeps working (user choice, 2026-11-30). |
| `.mcp.json`: `@playwright/mcp@0.0.86` for the main session | Lets the main agent inspect pages in a browser; agents keep Playwright Test as the source of truth. |
| `AGENTS.md` is a symlink to `CLAUDE.md`, which carries Next's managed block verbatim | One instruction file for all tools; `next dev` finds its block and doesn't rewrite the file. |
| Projects: Desktop Chrome + Pixel 7 | Covers mobile layout with one extra project. |
| Scripts: `dev`, `build`, `start`, `test`, `e2e`, `lint`, `typecheck`, `format`, `format:check`, `screenshots` (`make:pdf` arrives in Slice 1) | One command per gate; the agents and `CLAUDE.md` refer to them by name. |
| Project `README.md` with owner, status, classification, commands | Required by `projects/README.md`. |
| `next.config.ts`: `partialPrefetching: false` (Slice 2, user choice, 2026-11-30) | With Cache Components and partial prefetching on, an unlisted `[slug]` gets the prerendered shell with HTTP 200 before `notFound()` runs, so the first hit on an unknown case study returned 200. Off, the first request waits for the real render and returns 404 every time (`node_modules/next/dist/docs/01-app/02-guides/incremental-static-regeneration-cache-components.md` lines 28–33). Cost: per-link instead of per-route prefetching on all sites. Dynamic pages must await `params` outside any `<Suspense>`/`loading.tsx`. |
| Map packages `leaflet@1.9.4`, `react-leaflet@5.0.0`, `@types/leaflet@1.9.23`, pinned exact (Slice 2, user approved) | react-leaflet 5 needs React 19 and Leaflet `^1.9`; Leaflet 2.x is not supported. |
