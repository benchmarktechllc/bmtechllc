# Decisions

Agreed 2026-12-09 for the three-day demo. See `SPEC.md`. Options considered: (A) this TypeScript stack, (B) a Python FastAPI voice server with a Next.js dashboard, (C) a managed voice-agent platform (Vapi or Retell) with Claude as its model. A won: one language, the schema and types shared between the voice server and dashboard, and full control of the conversation history and the greeting. C would keep law-firm call audio and transcripts with another vendor.

## Stack

| Area | Choice | Why (one line) |
|---|---|---|
| Language | TypeScript (strict), Node 22 LTS | One typed language for the voice server, dashboard, shared schema and tests. |
| Repo layout | pnpm workspaces: `apps/voice`, `apps/web`, `packages/core` (db, config, engine, tools) | The engine and schema are shared by the voice server, simulator and dashboard without duplication. |
| Telephony and speech | Twilio Programmable Voice + ConversationRelay (`<Connect><ConversationRelay>`) | Twilio does speech-to-text, text-to-speech and barge-in; we write no audio code. |
| Twilio SDK | `twilio` npm package | Typed TwiML builder and `validateRequest` for signature checks. |
| Voice server | Fastify + `@fastify/websocket` | Popular, typed, and serves the HTTP webhooks and the long-lived WebSocket in one process. |
| Conversation model (starting point) | `claude-sonnet-5-5`, `thinking: {type: "between_tools"}` (thinking off), effort `low`, streaming | Thinking off gives the lowest time to first spoken word. Opus 5.5 can't turn thinking off. |
| Comparison model | `claude-haiku-5-5`, `thinking: {type: "disabled"}`, effort `low` (changed 2026-12-09, see below) | A one-hour latency and quality check in Slice 2 settles the choice; we don't run a full study. |
| Agent loop | Manual streaming tool loop on the Messages API (`@anthropic-ai/sdk`) | We must stream tokens straight to speech, abort on interrupt, and keep data in our store. Managed Agents and the Tool Runner don't fit that. |
| Tool schemas | Zod, tools marked `strict: true`, `tool_choice: auto` | Validated inputs; forced `tool_choice` returns a 400 on Opus 5.5 and Sonnet 5.5. |
| Prompt caching | Frozen system prompt + fixed tool list with `cache_control`; per-call context (date, office open or closed, greeting already spoken) goes in the first user turn | A stable prefix means cache hits and lower latency. |
| Conversation history | Append-only; an interruption is recorded as a "caller heard only: …" note | Editing sent turns breaks the history-editing check (enforced on new accounts). |
| Refusal handling | Check `stop_reason: "refusal"`; server-side `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`), then the callback path | A declined reply arrives as HTTP 200; the caller always gets a safe exit. |
| Post-call summary | `claude-opus-5-5`, structured output (`output_config.format`), effort `medium` | Not latency-sensitive; fixed JSON shape; runs once per call. |
| Database | PostgreSQL 17 | Transactional booking and unique constraints; well known. |
| ORM and migrations | Drizzle ORM + drizzle-kit | Typed schema shared across apps; SQL-first migrations. |
| Dashboard | Next.js (App Router, server components) | Popular and typed; reads Postgres directly through `packages/core`. |
| UI | Tailwind CSS + shadcn/ui | Fast, accessible components without design work. |
| Live updates | Client polling every 5 s (`router.refresh()`) | "Within seconds" without the complexity of WebSockets or SSE. |
| Staff auth | Better Auth, email and password, users created by a seed script | Typed, works with Drizzle, and records who marked an item done. |
| Background jobs | In-process in the voice server: summary on socket close (Twilio status callback as backstop), daily slot generation | No queue infrastructure for a demo; idempotent through unique keys. |
| Config | Zod-validated env + `firm.config.ts` (firm name, timezone, hours, slot length, attorney count, fee statement, closing line, consent wording) | Firm-specific text lives in one checked place. |
| Tests | Vitest; the text simulator drives the same engine; a Claude rubric grader for advice pressure | One runner for unit and scenario tests. |
| Lint and format | ESLint + Prettier, `tsc --noEmit` | Standard and documented. |
| Logging | pino (Fastify's logger), call SID on every line, no transcript text in logs | Debug calls without leaking content. |
| Hosting (demo) | Docker Compose on the BMTech dev workstation: postgres, voice, web, cloudflared | Already available; Compose matches local development. |
| Public URL | Named Cloudflare Tunnel on a BMTech-owned domain, `voice.<domain>` only | Stable `wss://` for Twilio with no inbound ports opened. |
| Dashboard access | Not routed through the tunnel; staff use an SSH tunnel to port 3000 | The public surface stays at the three signed voice endpoints. |
| Pilot hosting | Move to a managed host in a US region before any real caller | The workstation holds other clients' code and has 2 vCPU / 3.7 GB RAM. |

## Changes after 2026-12-09

| Date | Change | Why | Revisit |
|---|---|---|---|
| 2026-12-09 | **Temporary:** Cloudflare quick tunnel (`cloudflared tunnel --url`, random `*.trycloudflare.com` address) instead of a named tunnel on a BMTech domain | No BMTech domain is on Cloudflare yet; this unblocks Slice 1 without one. The address changes on every cloudflared restart, so the Twilio number's webhook must be updated each time, and Cloudflare gives no uptime promise. | Before the Day 3 demo runs: move to a stable address (named tunnel on a BMTech domain, or another fixed-address tunnel if a new vendor is agreed). |
| 2026-12-09 | TypeScript 6.0 instead of 7.x | typescript-eslint 8.75 supports TypeScript `<6.1` only. | When typescript-eslint supports 7. |
| 2026-12-09 | Live-turn comparison model is `claude-haiku-5-5` (thinking off, effort low) instead of `claude-opus-5-5`; Opus stays for post-call summaries only | User call: Opus is likely too slow for live turns, and it can't turn thinking off. Haiku 5.5 has no server-side refusal fallback, so if it wins, Slice 7 needs a client-side retry instead of `fallbacks: "default"`. | After the Slice 2 model check. |
| 2026-12-09 | Live-turn model settled: stay on `claude-sonnet-5-5` (`between_tools`, effort low). Haiku not used | Slice 2 model check, 5 scenarios x 3 runs each: Sonnet 15/15 passed, first text p50 883 ms / p90 1368 ms over 133 requests; Haiku 8/15 (lead phone saved wrong in 3 runs, greeting repeated in the first reply in 4), p50 815 ms / p90 1355 ms over 123 requests. Haiku's small speed gain doesn't make up for the failures, and Sonnet keeps the server-side refusal fallback for Slice 7. | If the demo calls miss the latency target. |
| 2026-12-09 | `welcomeGreetingInterruptible="none"` | The greeting carries the AI and transcription disclosure, so the caller always hears it in full. | — |
| 2026-12-10 | Outcome table reading (SPEC "Outcomes and tasks"): `info only` and `abandoned` apply only when no tool or fallback set an outcome, so a booked, callback, escalated or failed call gets no extra follow-up from them. `abandoned` = the caller hung up with neither a name nor a matter saved; a call the assistant ended (`end_call`) is `info only`. The `info only` follow-up uses the confirmed phone, else caller ID; `abandoned` uses caller ID only | The spec leaves these open. A non-urgent follow-up next to an escalation, booking or urgent follow-up would be noise in the queue; "hung up" and "ended normally" are told apart by who ended the call. User agreed. | — |
| 2026-12-11 | Demo call 6 is the failure fallback through caller silence (20 s), not a forced model error. The `FAULT_MODEL_FAILURE_FROM` switch built in Slice 10 is removed; a real-phone model-failure call moves to Slice 14 | User call: no fault-injection code in the demo server. Silence runs the same fallback on a real phone (line, hang-up, `failed`, urgent follow-up) with no extra code; the model-error trigger stays covered by the `failure-model-error` safety scenario and `failures.test.ts`. | Slice 14. |
| 2026-12-11 | Advice-pressure rubric grader: `claude-opus-5-5`, structured output (`output_config.format`), effort `medium` | User agreed. Grading is not latency-sensitive, and it reuses the post-call summary's model and settings, already verified against the API. | — |
| 2026-12-11 | Phone numbers: a caller ID Twilio sends in international E.164 form (any country) is used as is and confirmed aloud, not treated as blocked; Twilio's withheld-ID values (listed in `packages/core/src/phone.ts`) count as blocked. A number said aloud must still be a US number (area code not starting with 0 or 1), unless it is the caller's own caller ID. `pnpm demo:report --check` now also checks that the lead phone equals the caller ID | Demo run 1: every test call came from a non-US caller ID, so the assistant asked for a number each time, and a local number given aloud was saved as `+1` plus its digits. User chose this over US-only or international numbers everywhere. | Slice 14 (pilot readiness): whether a US firm takes non-US numbers spoken aloud. |
| 2026-12-11 | Practice areas gain `landlord_tenant` (prompt hint: rent, leases, security deposits, evictions); migration 0006 adds the enum value, SPEC Caller loop step 3 lists it | Demo run 1: a security-deposit call had no fitting area and was saved as `other`. Dante asked for it after the run. | — |
| 2026-12-11 | Closing line is split: "Just so you know, this call doesn't make you a client of the firm." on every call, and "The attorney will go over that at your consultation." only after a booking. The fee statement is only the free-consultation sentence (no "go over any fees") | Requested by Dante after the demo run: callback, escalation and failure calls have no consultation, and the fees sentence was fee talk beyond the free-consultation line. | — |
