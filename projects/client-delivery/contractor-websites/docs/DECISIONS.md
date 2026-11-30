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

## 3. Agents

The Claude Code agent files go in `.claude/agents/`. The tool lists are allowlists; path rules beyond what `tools` can express are enforced by `PreToolUse` hooks in `.claude/hooks/` (the exact frontmatter keys are confirmed against the Claude Code docs before the files are written).

| Agent | Model | Tools | Write scope | Justification |
|---|---|---|---|---|
| main (orchestrator) | session model | all | `docs/`, `CLAUDE.md`, git commits after your go-ahead | Owns gates, cycle counts and approvals; delegates the volume work. |
| architect | Opus | Read, Grep, Glob | none | Planning benefits most from the strongest model, and read-only means it can't drift into building. |
| frontend-dev | Sonnet | Read, Grep, Glob, Edit, Write, Bash | `src/app/**` (except `api/`), `src/components/**`, `src/styles/**`, `public/**` | UI volume work on a cheaper model; split from backend so failures route to one owner. |
| backend-dev | Sonnet | Read, Grep, Glob, Edit, Write, Bash | `src/app/api/**`, `src/lib/**`, `src/data/**`, `proxy.ts`/`middleware.ts`, `scripts/**` | Deterministic simulation logic and data, which is unit-testable on its own. |
| tester | Sonnet | Read, Grep, Glob, Edit, Write, Bash | `tests/**`, `playwright.config.ts` only (hook-enforced) | Can't "fix" a failure by editing product code; reports to the owning builder instead. |
| reviewer | Opus | Read, Grep, Glob, Bash limited to `git diff`/`log`/`show`/`status` (hook-enforced) | none | An independent, read-only judge of the diff; BLOCKING vs non-blocking findings. |

**Failure routing:** the tester tags each failure `frontend` or `backend` by the owning path above; the main agent sends it to that builder.

**Gates (in `CLAUDE.md`):** the architect plan waits for your approval → build → test → review → the main agent shows you the BLOCKING findings → commit only after your go-ahead. A slice gets at most two test-fix cycles; when the cap is hit, the main agent stops and escalates with the failing tests, both attempts and the diagnoses.

## 4. Skill assignments

Installed with `npx skills add <repo> --skill <name>` into `.claude/skills/` and wired through each agent's `skills` field after I read every SKILL.md.

| Agent | Skill (source) | Justification |
|---|---|---|
| main | `brainstorming` (obra/superpowers) | Structures the per-slice clarification with you before the architect plans. |
| architect | `writing-plans` (obra/superpowers) | Produces bite-sized, file-level plans you can approve at the gate. |
| architect | `vercel-composition-patterns` (vercel-labs/agent-skills) | Guides the shared-component APIs (compound components, no boolean-prop sprawl). |
| frontend-dev | `frontend-design` (anthropics/skills) | Pushes each theme toward a distinctive, non-template look. |
| frontend-dev | `vercel-react-best-practices` (vercel-labs/agent-skills) | Keeps client boundaries, re-renders and bundles in check (matters for the Leaflet import). |
| backend-dev | `next-best-practices` (vercel-labs/next-skills) | Covers route handlers, the request guard, cookies and the App Router conventions it owns. |
| tester | `playwright-best-practices` (sanity-io/sanity) | Resilient locators and web-first assertions cut flakiness within the two-cycle cap. |
| tester | `webapp-testing` (anthropics/skills), for visual spot-checks only | Captures the desktop and mobile screenshots for your review; Playwright Test stays the source of truth. |
| reviewer | `requesting-code-review` (obra/superpowers) | Gives a consistent review structure and severity grading. |
| reviewer | `web-design-guidelines` (vercel-labs/agent-skills) | Checks UI and accessibility against a known guideline set. |
| reviewer | `differential-review` (trailofbits/skills), optional | Security-minded diff review; worth having for the cookie guard and upload handling. |

## 5. Tooling

| Choice | Justification |
|---|---|
| `create-next-app` with TypeScript, Tailwind, ESLint, App Router, `src/` | Standard baseline, so agents follow documented conventions. |
| `@playwright/test` + `@axe-core/playwright`, `webServer` = build + `next start` | Tests the same production build used in the demo. |
| Projects: Desktop Chrome + Pixel 7 | Covers mobile layout with one extra project. |
| Scripts: `typecheck`, `lint`, `build`, `start`, `test:e2e`, `make:pdf` | One command per gate; the agents and `CLAUDE.md` refer to them by name. |
| Project `README.md` with owner, status, classification, commands | Required by `projects/README.md`. |
