# BMTech Website Concepts — Decisions

Status: DRAFT, awaiting approval. Significant changes to these need user approval.

## Stack (Option A: static Next.js + Tailwind + Radix)
| Area | Choice | Justification |
|---|---|---|
| Framework | Next.js App Router, `output: 'export'` | Required by the user; static export fits the no-backend, free-host decisions. |
| Language | TypeScript, `strict` | Typed content and logic catch errors across two concepts. |
| Styling | Tailwind CSS v4 with CSS-variable tokens per concept | Separate token sets make two identities cheap and keep them from bleeding together. |
| Primitives | Radix UI | Accessible dialog, tabs, tooltip and focus handling without hand-rolling. |
| Command palette | `cmdk` on Radix Dialog | Established Cmd+K pattern for Control Room. |
| Motion | Motion (framer-motion successor) | Declarative animation with reduced-motion support. |
| State/persistence | One typed, versioned `localStorage` store with in-memory fallback | Prototype-only, no PII leaves the browser; survives unavailable or corrupt storage. |
| Unit tests | Vitest + Testing Library | Fast, TS-native. |
| E2E/a11y | Playwright + axe-core | Journeys, responsive checks and accessibility in one runner. |
| Lint/format | ESLint, Prettier | Standard. |
| Hosting | Cloudflare Pages, direct upload from GitHub Actions, per-branch previews | Free, leaves the existing GitHub Pages deployment alone, and receives only the built static files, never this monorepo (which also holds client work). The user creates the account and Pages project before Slice 2; Slice 1 does not depend on it. |
| Quality in CI | Lighthouse CI, Playwright network guard, import-boundary lint rule | Performance, no-outbound-requests and concept isolation are checked from Slice 1, not only at the quality gates. |

## Architecture
- One Next.js app, two route groups, `/blueprint` and `/control-room`, plus a `/` chooser.
- `src/core/` holds shared pure logic only: ROI engine, assessment scoring, scheduler (injectable clock), simulated-agent engine, typed store, content schemas. It has no UI and no styling. Behavior is defined in SPEC §6a–§6b.
- A dev-only, unstyled harness route exercises the core flows end to end before either concept has UI. It is excluded from production builds: its page file is `page.harness.tsx` under `src/app/dev/harness/`, and `next.config.ts` adds `harness.tsx` to `pageExtensions` only in the dev server phase or when `BMTECH_HARNESS=1`. `scripts/build-e2e.mjs` sets that variable for the sub-path build only (it clears `.next` between builds), so the root build and `out/` never contain it. ESLint forbids `core/`, `content/`, `ui/` and the concepts from importing `src/app/dev`, and the harness from importing `src/concepts`.
- An ESLint boundary rule forbids imports between the two concept folders.
- `src/content/` holds typed illustrative content, shared by both concepts.
- `src/concepts/blueprint/` and `src/concepts/control-room/` hold all UI, tokens and layouts for each concept. A concept never imports from the other.
- `src/ui/` holds only unstyled, concept-neutral primitives wrapped from Radix, plus the `SimulatedBadge`.
- **Core imports content ids (Slice 6):** `src/core/flow/stores.ts` imports runtime id lists (industries, business functions, assessment questions) from `src/content` so stored values are validated against the real data. It is the only core module doing so; the other core modules import types only. The guards in `core/flow/index.ts` still take the id lists as parameters.

- **Per-concept 404 (Slice 7, approved):** the Blueprint 404 is a normal noindex page copied to `out/blueprint/404.html` by `scripts/concept-404.mjs`, and `build` is `next build && node scripts/concept-404.mjs`. Rejected: a root `not-found.tsx` branching on `usePathname` (ships both concepts' 404 code everywhere, flashes generic content, bleeds tokens) and experimental `globalNotFound` (still one page). A `not-found.tsx` inside the concept only handles `notFound()` calls, never unmatched URLs in an export. Control Room needs the same step in Slice 12. Cloudflare Pages serving the nearest `404.html` was verified on the branch preview (2026-12-08).
- **Blueprint assess flow (Slice 10, approved):** `useAssessFlow` lives in `src/concepts/blueprint/assess/`. Superseded by the Slice 14 entry below. The flow is a single route with the step kept in the store, not in the URL. Back and Edit controls were added to the steps. Slots are chosen with native radios. Currency is shown with "$". `dimensionLabels` live in `src/content/assessment`.
- **Shared revenue-flow hook (Slice 14):** the flow state machine moved from `src/concepts/blueprint/assess/useAssessFlow.ts` to `src/ui/flow/useRevenueFlow.ts` (`useRevenueFlow(stores, titles)`, plus `useLocalDateKey`) so Control Room does not duplicate it. Each concept keeps its own stores, step titles and markup; `useAssessFlow.ts` is a thin wrapper that still exports `STEP_TITLES`. The pure formatters moved to `src/core/format` (Blueprint `assess/format.ts` re-exports them for existing tests). `ui/` imports only `core/` and `content/`, which the ESLint boundary rule allows.
- **Slice 7 dependencies (approved):** added `@radix-ui/react-dialog` for the mobile drawer (Slice 12 needs it too). Testing Library and Motion stay deferred; behavior is tested with Playwright and the pure `buildSystemsMap` is unit tested. Fonts: see Blueprint restyle.
- **`prefetch={false}` (Slice 7):** set on Blueprint rail and home links because Next prefetched pages that do not exist yet and the smoke test failed on the 404 responses. Per-item via `available` from Slice 8 to Slice 9. **Slice 10 (approved):** it is now unconditional on every rail link and the brand link (`shell/RailNav.tsx`, `shell/BlueprintShell.tsx`). With all pages built, the per-item flag let production prefetch send same-origin HEAD requests (verified: for example `HEAD /blueprint/method/`), which the journey 4 test rejects because only GET is allowed. Rejected: relaxing that test to allow HEAD (weakens the no-extra-requests guard). `available` still marks which pages exist but no longer affects the shell.
- **Catalog logic and URL filters (Slice 8, approved):** `src/core/catalog` (filter, parse, query) and `stepStatusAt` in `core/simulation` are shared pure logic so Control Room's `/agents` (Slice 12) reuses them. Filter state is in the URL query, read with `useSearchParams` inside `<Suspense>` (required for a static export), and written with `router.push` so Back restores filters (the approved plan said `replace`; a test requires one history entry per change). Detail routes are `/blueprint/catalog/agents/[slug]` and `/industries/[id]`. Rejected: component-only state (not shareable, lost on reload).
- **Insights, work routes and label (Slice 9, approved):** `core/insights` and `core/work` are shared pure logic for Control Room (Slice 13). Search updates the URL with a debounced `replace` and tag changes use `push`, so Back does not step through keystrokes. `IllustrativeLabel` is a shared `src/ui` primitive. `/blueprint/work/[slug]` was added beyond SPEC section 5. Credibility reuses existing content; no new content type.

## Design system and component strategy
Separate identities by construction: each concept has its own tokens (color, type, spacing, radius, motion), layout shell, navigation and component skin. Sharing is limited to `core/` logic and neutral primitives. A shared visual component is allowed only if both concepts can skin it without it looking alike.

## Data and persistence
Typed content in the repo and `localStorage` for user input, with a visible "clear my data" action. No cookies, no analytics, no backend, no secrets.

## Hosting and deployment
Static export deployed to Cloudflare Pages by direct upload. The existing CI workflow already builds the app; in Slice 2 a deploy job, added only after the user approves it, uploads the built `out/` folder with `wrangler pages deploy`. Each deployed branch gets its own preview URL. Cloudflare never sees the repository, only the static output. No change is made to `.github/workflows/deploy-pages.yml`. CI keeps running lint, typecheck, unit, e2e, the network guard and Lighthouse CI.

- **Credentials:** a Cloudflare API token and account id are stored as GitHub secrets by the user. Claude never reads or handles their values, and they never appear in the repo, logs or docs.
- **Preview privacy:** previews are public, unlisted `*.bmtech-ce1.pages.dev` URLs (decided 2026-12-07). Cloudflare Access was dropped because its free plan asks for a payment card. Accepted risk: anyone with a URL can load a preview, and URLs are guessable from branch names. Mitigations: content is fictional with no client or personal data, `noindex` is set on previews, and only branches we choose are deployed. Revisit Access if the content ever includes anything sensitive.
- **Base path:** previews are served from the root of their own domain, so `BASE_PATH` stays empty there. The app is still built and tested under a sub-path from Slice 1, so it stays host-portable.
- **Production:** production deploys need an explicit request.
- **Fork PRs:** they cannot use secrets, so they get no preview. This is acceptable while work happens on branches in this repository.
- **Approval:** any new workflow needs approval.

## Agents and skills
The main agent owns planning, delegation, integration, Git and approval gates. Agent definitions are created in Slice 1 under `projects/bmtech-website/.claude/agents/`.
| Agent | Model | Responsibility | Tools |
|---|---|---|---|
| architect | Opus | Architecture, contracts, per-slice plans | Read-only |
| frontend-dev | Sonnet | UI, layouts, animation, integration | Read/write in `src/` |
| quality-engineer | Sonnet | Tests, Playwright, responsive and a11y checks, independent review | Read all; write only tests and test config |

Skill approval runs alongside Slice 1 and does not block its acceptance. Skills: no skill is installed yet. Candidates are Anthropic's public `frontend-design` (frontend-dev) and `webapp-testing` (quality-engineer). Each `SKILL.md` is inspected and approved by the user before installation, then assigned in the agent definition. Names are unverified until inspected.

## Process gates
Per slice: architect plan → user approval for architectural changes → quality-engineer writes tests first → frontend-dev implements → quality-engineer reviews independently → main agent shows review findings → commit only after user approval. No commits, pushes or deploys without an explicit request.

## Assumptions and trade-offs
- The scope question was unanswered, so all four proposed non-goals are assumed out. Revisit if wrong.
- The existing site (Vite + React) is not reused. Only its content intent is read for context.
- Proof Ledger, Live Lab and Guided Advisor are not in the repository; they are known only from the brief.
- Fully simulated AI is cheap and safe but does not prove real capability. This is stated in the UI.
- Illustrative content carries a risk of reading as real, so labelling is mandatory and tested.
- Two concepts in one app share a build and a deploy, which is simple. Next.js does not isolate route-group styles automatically, so token scoping is checked by tests and per-route bundle-size budgets rather than assumed.
- Cloudflare Pages is chosen, but its free-plan terms for commercial use are unverified; the user should check them. The account, Pages project and API token are the user's setup and gate only Slice 2.
- The ROI, assessment and scheduler values in SPEC §6a are proposals awaiting user approval.
- Slice 1 pinned ESLint 9 and TypeScript ~6.0 because eslint-config-next and typescript-eslint do not yet support the newer majors. It also added `format`, `format:check` and `lhci` scripts and a repo-root CI workflow (`.github/workflows/bmtech-website-ci.yml`, path-filtered to this project).

## Slice 12 decisions (Control Room shell, fleet and agents)
- **Command palette on Radix Dialog, no cmdk.** `cmdk` would be a new dependency. The palette is a Radix Dialog (already installed) with a hand-written combobox and listbox (`aria-activedescendant`). Matching and shortcut logic is pure and unit-tested in `palette.ts`. Navigate commands read "Go to <label>" so the group heading "Agents" and the nav item are not the same text.
- **Geist fonts from the Next.js package.** Control Room uses Geist and Geist Mono, copied once from `node_modules/next/dist/next-devtools/server/font/` (variable weight, Latin subset only) into `src/concepts/control-room/fonts/` and loaded with `next/font/local`, so no font is requested at runtime. The files carry the copyright "The Geist Project Authors" but not the licence text. Geist is published under SIL OFL 1.1 (vercel/geist-font), and the OFL text is committed beside the files. This could not be verified offline, so confirm it at https://github.com/vercel/geist-font before launch.
- **Function filter added to the Control Room catalog.** The slice brief named an industry filter; the catalog logic in `core/catalog` already supports Function, so the page offers both, matching the Blueprint contract.
- **Fleet and console helpers stay concept-local.** `fleet.ts` and `agents/console.ts` live under `src/concepts/control-room/` because only this concept uses them. Move them to `core/` if Blueprint ever needs them.
- **Pause control.** The fleet clock has a Pause or Resume button (WCAG 2.2.2, moving content), and under `prefers-reduced-motion` it does not run and says "Paused (reduced motion)". There are no infinite CSS animations, so the dashboard has nothing to cancel.
- **404 per concept.** `scripts/concept-404.mjs` now copies both concepts' `page-not-found` pages and fails (exit 1, naming each missing path) if either is absent.

## Slice 13 decisions (Control Room missions, protocol and intel)
- **Credibility on Intel.** Control Room has no Work page, so the credibility section sits at `#credibility` on `/control-room/intel/`. Mission pages link to it. The authority article titles there are plain text, not links, because the list above already links every article.
- **Extra route.** `/control-room/missions/[slug]` was added beyond SPEC section 5, as Slice 9 did for Blueprint work.
- **Helpers are concept-local and deliberately duplicated.** `IntelExplorer`, `ArticleList` and `ArticleDetail` are rewritten with `cr-` tokens rather than imported from Blueprint (ESLint boundary). Shared logic stays in `core/insights`, `core/work` and `core/hash`. `missionCode`, `missionLog` and `pipelineIndexForKey` live under `src/concepts/control-room/`.
- **Query echo.** The no-results message shows the normalized query as literal text (React escapes it) instead of Blueprint's `displayQuery` stripping, because the Control Room XSS test expects the literal text.

## Slice 15 decisions (Control Room quality gate, chooser, handoff)
- **Neutral chooser.** `src/app/chooser.css` defines `--ch-*` tokens under `.ch-root` with a system font stack; `page.tsx` is a server component. An ESLint zone (approved) forbids `src/app/page.tsx` importing `src/concepts`; `tests/unit/chooser-boundary.test.ts` also checks the page and CSS for `--bp-`/`--cr-`.
- **Shared Tailwind sheet.** `globals.css` imports both token files, and Tailwind compiles one shared stylesheet that `/` also loads, so a stylesheet scan for concept tokens cannot pass. `e2e/chooser.spec.ts` instead checks the chooser markup for concept classes and tokens. Scoping tokens per concept would need separate Tailwind entries; deferred, possibly as part of the restyle.
- **Screenshot-difference method.** No new dependency: both viewport screenshots are drawn on a canvas in the page via `data:` URLs and pixels differing by more than 32 in any RGB channel are counted. Threshold: at least 50% for each pair at both widths. Measured 95.9-98.9%.
- **Lighthouse.** `/` and Control Room thresholds raised to the Blueprint values (performance >= 0.9, accessibility >= 0.95, errors). Not yet run.
- **Control Room 404 wording** is "Signal lost: page not found"; tests match `/page not found/i`.

## Blueprint restyle (approved 2026-12-08)

- Style taken from a consultancy-site reference (style only; no text, logos or imagery copied). White paper, black ink, tint #ECF0F3, raspberry accent #BD4257 for fills, navy secondary #163B4E, radius 0.
- Split accent: `--bp-accent` is for fills with white text (5.15:1); `--bp-accent-text` #A8364A is for accent text on white and tint (6.38:1 and 5.57:1).
- AA-safe gray: `--bp-ink-muted` #5F656B (5.9:1 on white, 5.15:1 on tint). `--bp-rule` stays decorative; new `--bp-rule-strong` #7A8187 (3.95:1 on white, 3.45:1 on tint) marks tab, option and input borders. This closes the open unselected-tab 1.52:1 NIT from the Slice 7 review.
- Fonts: Bitter Bold (700 only, so serif is used for h1 to h3 only), Inter 400 and 600, IBM Plex Mono kept; all OFL licences committed beside the files. Source Serif 4 and IBM Plex Sans removed. Replaces the Slice 7 fonts line.
- Home: proof cards use only content counts and the core ROI function on the default inputs, each with the Illustrative example label; no logos or client results. The closing call to action is named "Start the assessment" to avoid duplicating other link names.
- Rail and mobile drawer structure and accessible names unchanged; no desktop top bar.

## Lighthouse CI sharding and runs (2026-12-08)
- **Sharding.** CI runs Lighthouse as a 4-shard matrix (`scripts/lhci-shard.mjs`); every URL in `lighthouserc.json` is in exactly one shard (unit test). The combined job exceeded its 30-minute limit.
- **1 run per URL (user decision, replaces 3).** Cuts the work to a third. Performance scores from a single run on a shared runner are noisier, and the performance assertion stays an error, so a failure may be noise: re-run before treating it as a regression. Accessibility is stable. Revisit if flakes appear (options: 2 runs, or performance as a warning in CI).
