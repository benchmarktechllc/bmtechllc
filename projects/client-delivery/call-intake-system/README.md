# Call Intake System

An AI phone receptionist for a fictional US law firm. A real call to a Twilio number is answered and taken through intake, then gets a consultation booking, a callback or an escalation. Staff see the result in a dashboard within seconds of hang-up.

| | |
|---|---|
| Owner | fanuel-mengistu |
| Status | active: three-day internal demo, build not started |
| Data classification | synthetic only. No real callers, client data or audio. |
| Category | client delivery (demo for prospective law-firm clients) |

## Problem and success measure

Law firms miss calls and lose intake details after hours. The demo shows an AI receptionist that does intake safely: no legal advice, transcription disclosed, emergencies escalated. Success is the "Done when" section of [`docs/SPEC.md`](docs/SPEC.md): six demo calls run clean three times in a row on a real phone, the scenario suite passes, and the latency targets are met or the gaps are written down.

## Documents

| File | Purpose |
|---|---|
| [`docs/PROGRESS.md`](docs/PROGRESS.md) | Current state, next step, handoff log |
| [`docs/SPEC.md`](docs/SPEC.md) | What the demo does (the source of truth) |
| [`docs/TASKS.md`](docs/TASKS.md) | Build slices, schedule, cut list |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Stack and why |
| [`docs/implementation-plan.md`](docs/implementation-plan.md) | Background design (superseded where it differs from the spec) |
| [`AGENTS.md`](AGENTS.md) | Rules and workflow for coding agents |

## Stack (summary)

TypeScript pnpm monorepo: Fastify voice server bridging Twilio ConversationRelay to Claude, Next.js staff dashboard, Postgres with Drizzle, run with Docker Compose on the BMTech workstation, voice endpoint published through a Cloudflare Tunnel. Details are in `docs/DECISIONS.md`.

## Setup and commands

Not built yet. Slice 1 adds the workspace, `.env.example`, Docker Compose and the commands (`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm sim`, `docker compose up`). Update this section when it does.

## Deployment and access

Docker Compose on the BMTech dev workstation. Only `voice.<domain>` is public, through a named Cloudflare Tunnel, and its endpoints verify Twilio signatures. The dashboard is reachable only through an SSH tunnel to `127.0.0.1:3000`. Any pilot with real callers needs the "Before any pilot" list in `docs/SPEC.md` done first.
