# Agent guide: Call Intake System

Instructions for any coding agent (Claude Code, Codex, or others) working in this project. Read this file fully before changing anything.

## Start here (every session)

1. `docs/PROGRESS.md`: where the build stands, what's next, open blockers, cuts taken. **Start from its "Next step".**
2. `docs/SPEC.md`: what the demo must do and the "Done when" rules.
3. `docs/TASKS.md`: the slice you're working on (goal, context, acceptance criteria, out of scope), the schedule, and the cut list.
4. `docs/DECISIONS.md`: the agreed stack. Don't swap a library or pattern without asking.
5. `docs/implementation-plan.md`: background design only. Read it only for extra context.

**Which doc wins:** `SPEC.md` > `DECISIONS.md` > `TASKS.md` > `implementation-plan.md`. The plan's earlier model choice (Opus first, Haiku comparison) and its "proposed" status are superseded. If two docs conflict in a way this order doesn't settle, stop and ask.

## How work is done

- **One slice at a time, in the `TASKS.md` order.** A slice is done only when every acceptance criterion holds. Don't start work that is out of scope for the slice, and don't pull stretch slices (11+) in before Slice 10 is done.
- **Check before you start.** Confirm the previous slice is marked done in `PROGRESS.md`, and confirm the prerequisites the slice needs (Twilio number, API key, tunnel, domain) are listed as available. If one is missing, follow the fallback in `TASKS.md` (start with Slice 2) and record it.
- **Verify with commands, not by reading the code.** Run `pnpm lint`, `pnpm typecheck` and `pnpm test` (once Slice 1 creates them), plus the slice's own checks. Report the real output. Criteria that need a real phone call are marked "needs real call" in `PROGRESS.md` until a person has made the call. Never mark them done on your own.
- **Scenario tests are statistical.** Run each one 3 times. Safety scenarios (danger escalation, advice pressure, consent objection, model failure) must pass 3 of 3, the rest 2 of 3. A failing scenario is investigated, never rerun until it's green.
- **Update `docs/PROGRESS.md` before you stop**, even mid-slice: what you did, what's verified, what's left, and the exact next step. The next agent has only this file and the git history.
- **Cuts.** Take cuts only in the `TASKS.md` order and only when a checkpoint is missed. Record each one in `DECISIONS.md` and `PROGRESS.md`. The "Never cut" list is never cut.
- **Decisions.** Any change to the stack, the schema shape, or a spec rule goes in `DECISIONS.md` with a one-line reason, after the user agrees.

## Hard rules

- **Synthetic data only.** No real client names, numbers, call audio or transcripts. The firm is fictional, and every caller is a team member reading a made-up story.
- **Secrets live in env only.** Never commit `.env*` files (except `.env.example` with placeholder values), API keys, Twilio auth tokens or tunnel credentials. Never print them in output, logs, commits or PRs.
- **No transcript text in logs.** Log the call SID on every line, but never what was said.
- **The greeting is exact.** It's spoken by Twilio as `welcomeGreeting`, word for word from `SPEC.md`, and a test asserts it. The model never speaks or repeats it.
- **No legal advice** in prompts, fixtures or the fallback text. See Guardrails in `SPEC.md`.
- **Conversation history is append-only.** Never edit a turn that has already been sent to Claude. Record interruptions as a "caller heard only: …" note.
- **Twilio signatures are checked** on every webhook and on the WebSocket upgrade. Don't add a bypass, even for local testing. Use the simulator instead.
- **Network exposure.** Only `voice.<domain>` goes through the Cloudflare tunnel. The dashboard binds to `127.0.0.1:3000` and is reached over an SSH tunnel; the only exception is the opt-in `cloudflared-web` service (profile `dashboard-tunnel`, `DECISIONS.md` "Dashboard link"), started only with Dante's direct OK. Postgres gets no host port, or `127.0.0.1` on a free port (5432 is already in use on this workstation).
- **Shared workstation.** It has 2 vCPU and 3.7 GB RAM and holds other projects. Stay inside this directory. Don't touch other projects' containers, ports or files.
- **Self-contained project.** Don't copy config or code from sibling projects in this repo. Justify each choice on its own merits.
- **Ask before** committing, pushing, deploying, starting the public tunnel, placing real calls, buying or changing Twilio or Cloudflare resources, or deleting data.

## Repository conventions

- Layout (created in Slice 1): pnpm workspaces `apps/voice` (Fastify + WebSocket), `apps/web` (Next.js), `packages/core` (db, config, engine, tools). Tests sit next to the code they cover or in a package's `tests/` folder.
- TypeScript strict on Node 22 LTS. Zod for config and tool schemas. Drizzle for the schema and migrations (a migration for every schema change, never hand-edited SQL in the database).
- Firm-specific text (firm name, timezone, hours, fee statement, closing line, consent wording) lives only in `firm.config.ts`.
- Model IDs and API parameters are listed in `DECISIONS.md`. Check them against the current Anthropic docs before writing API code, not from memory.
- Branches follow `docs/standards/branch-naming.md` at the repo root. The current branch is `feature/call-intake-system`.
- Commit messages: short imperative summary that names the slice, e.g. `Slice 2: add intake engine and simulator`.

## Commands

See "Setup and commands" in `README.md`. Before a slice is done: `pnpm lint`, `pnpm typecheck` and `pnpm test` with Postgres up and `DATABASE_URL` set, so the database tests run instead of being skipped. `pnpm sim` comes in Slice 2.

Gotchas:

- Import `@intake/core/migrate` only from the voice server and tests. The web bundler can't handle the migrations folder.
- pnpm enforces a minimum release age on dependencies. If a version is too new, pick an older one. Don't add a `minimumReleaseAgeExclude` entry. Only packages listed under `allowBuilds` in `pnpm-workspace.yaml` may run install scripts.
- The quick-tunnel address changes on every cloudflared restart. Twilio's webhook must be updated to match (`pnpm tunnel:url`).
