# Call Intake System

An AI phone receptionist for a fictional US law firm. A real call to a Twilio number is answered and taken through intake, then gets a consultation booking, a callback or an escalation. Staff see the result in a dashboard within seconds of hang-up.

|                     |                                                         |
| ------------------- | ------------------------------------------------------- |
| Owner               | fanuel-mengistu                                         |
| Status              | active: three-day internal demo, Slice 1 in progress    |
| Data classification | synthetic only. No real callers, client data or audio.  |
| Category            | client delivery (demo for prospective law-firm clients) |

## Problem and success measure

Law firms miss calls and lose intake details after hours. The demo shows an AI receptionist that does intake safely: no legal advice, transcription disclosed, emergencies escalated. Success is the "Done when" section of [`docs/SPEC.md`](docs/SPEC.md): six demo calls run clean three times in a row on a real phone, the scenario suite passes, and the latency targets are met or the gaps are written down.

## Documents

| File                                                         | Purpose                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------- |
| [`docs/PROGRESS.md`](docs/PROGRESS.md)                       | Current state, next step, handoff log                         |
| [`docs/SPEC.md`](docs/SPEC.md)                               | What the demo does (the source of truth)                      |
| [`docs/TASKS.md`](docs/TASKS.md)                             | Build slices, schedule, cut list                              |
| [`docs/DECISIONS.md`](docs/DECISIONS.md)                     | Stack and why                                                 |
| [`docs/implementation-plan.md`](docs/implementation-plan.md) | Background design (superseded where it differs from the spec) |
| [`AGENTS.md`](AGENTS.md)                                     | Rules and workflow for coding agents                          |

## Stack (summary)

TypeScript pnpm monorepo: Fastify voice server bridging Twilio ConversationRelay to Claude, Next.js staff dashboard, Postgres with Drizzle, run with Docker Compose on the BMTech workstation, voice endpoint published through a Cloudflare Tunnel. Details are in `docs/DECISIONS.md`.

## Setup and commands

Needs Node 22, pnpm 12 (`corepack enable`), and Docker Compose.

```sh
pnpm install
cp .env.example .env      # then fill in POSTGRES_PASSWORD, DATABASE_URL, TWILIO_AUTH_TOKEN, BETTER_AUTH_SECRET and STAFF_SEED_PASSWORD
docker compose up -d postgres
set -a; . ./.env; set +a  # lets the database tests run; without DATABASE_URL they are skipped
pnpm lint && pnpm typecheck && pnpm test
```

| Command                                                       | What it does                                                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint`                                                   | ESLint and the Prettier check (`pnpm format` fixes formatting)                                                                                                            |
| `pnpm typecheck`                                              | `tsc` in every package                                                                                                                                                    |
| `pnpm test`                                                   | Vitest: unit tests, plus the database tests when `DATABASE_URL` is set                                                                                                    |
| `pnpm db:generate --name <name>`                              | New Drizzle migration after a schema change. The voice server applies migrations at startup.                                                                              |
| `pnpm dev:voice` / `pnpm dev:web`                             | Run one app on the host, reading `.env`                                                                                                                                   |
| `docker compose up -d`                                        | postgres, voice, web (127.0.0.1:3000) and cloudflared                                                                                                                     |
| `pnpm seed:staff`                                             | Creates the two demo staff users (Riley Ortega, Sam Whitfield, `@gavelhead.test`) or resets their password to `STAFF_SEED_PASSWORD` from `.env`. Applies migrations first |
| `WEB_BASE_URL=http://127.0.0.1:3000 pnpm test apps/web/tests` | Also checks the running dashboard: every page redirects to sign-in without a session, or with a made-up cookie                                                            |
| `pnpm tunnel:url`                                             | Prints the current quick-tunnel address and the Twilio webhook URLs to set                                                                                                |
| `pnpm sim`                                                    | Text chat with the engine as the caller (`--blocked`, `--from`, `--at <ISO>`, `--model haiku`, `--keep`). Reads `.env`; calls the Anthropic API                           |
| `pnpm scenarios`                                              | Scenario suite, 3 runs each, pass rules from the spec (`--only a,b`, `--runs`, `--model haiku`). Reads `.env`; calls the Anthropic API                                    |

Layout: `packages/core` (firm config, greeting, env, database, conversation engine in `src/engine`, simulator and scenarios in `sim/`), `apps/voice` (Fastify, Twilio webhooks and the ConversationRelay WebSocket), `apps/web` (Next.js dashboard).

### Connecting the Twilio number (quick tunnel)

1. `docker compose up -d`, then `pnpm tunnel:url`.
2. In the Twilio Console, set the number's **A call comes in** webhook (HTTP POST) to `<url>/twiml` and **Call status changes** to `<url>/call-status`.
3. Repeat both steps whenever cloudflared restarts, because the address changes each time.

## Deployment and access

Docker Compose on the BMTech dev workstation. Only `voice.<domain>` is public, through a named Cloudflare Tunnel, and its endpoints verify Twilio signatures. The dashboard is reachable only through an SSH tunnel to `127.0.0.1:3000`. Any pilot with real callers needs the "Before any pilot" list in `docs/SPEC.md` done first.
