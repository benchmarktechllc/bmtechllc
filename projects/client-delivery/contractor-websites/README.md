# Contractor Website Showcase

- **Owner:** BMTech
- **Status:** active (setup complete; Slice 0 next)
- **Business problem:** a general-contractor prospect is choosing between a personal portfolio and a company website; their current site is a basic brochure. This demo shows five working alternatives.
- **Success measure:** all six routes run from a local production build and every must-have feature works end to end in the meeting (see `docs/TASKS.md`).

## Setup and commands

Requires Node 22+. Run from this directory.

```bash
npm install
npx playwright install chromium
npm run build && npm run start   # demo at http://localhost:3000
npm run typecheck && npm run lint && npm run test && npm run e2e
npm run build && npm run make:pdf   # regenerate public/vance/portfolio.pdf after vance content changes
git config core.hooksPath .githooks   # once per clone, from the repo root
```

Docs: `docs/SPEC.md` (what), `docs/DECISIONS.md` (how and who), `docs/TASKS.md` (slices). Agent workflow: `CLAUDE.md` and `.claude/agents/`.

## Data classification and access

Internal. All companies, people, projects, reviews and figures are fictional; there are no client data, credentials or API keys. Stock photos are free-licensed and listed in `public/images/CREDITS.md`. Map tiles come from OpenStreetMap at runtime (attribution shown on the map).

## Deployment and handoff

Not deployed. The demo runs locally on the presenter's laptop (`npm run build && npm run start`). Internet is needed only for map tiles.
