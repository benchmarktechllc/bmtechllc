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
| Hosting | Cloudflare Pages (or Netlify), per-branch previews | $0 and leaves the existing GitHub Pages deployment alone. The user chooses the host and connects the account before Slice 2 (preview deploy); Slice 1 does not depend on it. |
| Quality in CI | Lighthouse CI, Playwright network guard, import-boundary lint rule | Performance, no-outbound-requests and concept isolation are checked from Slice 1, not only at the quality gates. |

## Architecture
- One Next.js app, two route groups, `/blueprint` and `/control-room`, plus a `/` chooser.
- `src/core/` holds shared pure logic only: ROI engine, assessment scoring, scheduler (injectable clock), simulated-agent engine, typed store, content schemas. It has no UI and no styling. Behavior is defined in SPEC §6a–§6b.
- A dev-only, unstyled harness route exercises the core flows end to end before either concept has UI. It is excluded from production builds.
- An ESLint boundary rule forbids imports between the two concept folders.
- `src/content/` holds typed illustrative content, shared by both concepts.
- `src/concepts/blueprint/` and `src/concepts/control-room/` hold all UI, tokens and layouts for each concept. A concept never imports from the other.
- `src/ui/` holds only unstyled, concept-neutral primitives wrapped from Radix, plus the `SimulatedBadge`.

## Design system and component strategy
Separate identities by construction: each concept has its own tokens (color, type, spacing, radius, motion), layout shell, navigation and component skin. Sharing is limited to `core/` logic and neutral primitives. A shared visual component is allowed only if both concepts can skin it without it looking alike.

## Data and persistence
Typed content in the repo and `localStorage` for user input, with a visible "clear my data" action. No cookies, no analytics, no backend, no secrets.

## Hosting and deployment
Static export to a free host with preview URLs. No change to `.github/workflows/deploy-pages.yml`. A separate CI workflow runs lint, typecheck, unit, e2e, the network guard and Lighthouse CI. The app builds and is tested under a sub-path (`basePath`) from Slice 1. Once the user approves the preview-deploy workflow (Slice 2), CI may deploy per-branch previews automatically; production deploys still need an explicit request. Any other workflow added later needs approval.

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
- Hosting provider is not yet chosen; it needs the user's account hookup, which gates only Slice 2.
- The ROI, assessment and scheduler values in SPEC §6a are proposals awaiting user approval.
- Slice 1 pinned ESLint 9 and TypeScript ~6.0 because eslint-config-next and typescript-eslint do not yet support the newer majors. It also added `format`, `format:check` and `lhci` scripts and a repo-root CI workflow (`.github/workflows/bmtech-website-ci.yml`, path-filtered to this project).
