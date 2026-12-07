# BMTech Website Concepts

Two interactive prototypes of the BMTech site, in one static Next.js app:

- **Blueprint** at `/blueprint`: an editorial, document-style concept.
- **Control Room** at `/control-room`: a dark, console-style concept.

Status: active, Slice 1 (skeleton). Prototype only: no backend, no real AI calls, no personal data. All AI behavior is simulated and labelled, and case studies and articles are illustrative examples.

Specification and plan: [`docs/SPEC.md`](docs/SPEC.md), [`docs/DECISIONS.md`](docs/DECISIONS.md), [`docs/TASKS.md`](docs/TASKS.md).

## Setup

Requires Node 22.19 or later (`.nvmrc` pins 22).

```bash
npm ci
npx playwright install chromium   # once, for e2e and Lighthouse
```

## Commands

| Command             | What it does                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `npm run dev`       | Dev server on port 3000                                                   |
| `npm run build`     | Static export to `out/`                                                   |
| `npm test`          | Unit tests (Vitest)                                                       |
| `npm run e2e`       | Builds the root and `/preview/e2e` exports, then runs Playwright          |
| `npm run lint`      | ESLint, including the rule that blocks imports between the two concepts   |
| `npm run typecheck` | TypeScript, strict                                                        |
| `npm run format`    | Prettier, write (`format:check` to verify only)                           |
| `npm run lhci`      | Lighthouse CI against `out/` (run `npm run build` or `npm run e2e` first) |

Build under a sub-path with `BASE_PATH=/some/path npm run build`.
Lighthouse needs a Chrome binary. If none is installed, set `CHROME_PATH` to Playwright's Chromium.

## Viewing the dev server on the cloud workstation

The VS Code `/proxy/` URL breaks Next.js CSS. Use an SSH tunnel from your own machine:

```bash
ssh -N -L 3000:localhost:3000 <workstation>
```

Then open `http://localhost:3000/`.

## Data and deployment

No secrets or personal data. User input in later slices stays in the browser's `localStorage`. The site is a static export; preview hosting is Cloudflare Pages by direct upload, set up in Slice 2. The existing GitHub Pages deployment of the public site is unrelated and untouched.

CI: `.github/workflows/bmtech-website-ci.yml` runs on changes under this directory.
