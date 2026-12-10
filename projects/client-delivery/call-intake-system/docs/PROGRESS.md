# Progress and handoff

The single source of truth for where the build stands. Every agent updates this file before ending a session. Keep entries short and factual. Statuses: `not started`, `in progress`, `done`, `blocked`, `cut`. A criterion that needs a real phone call stays "needs real call" until a person confirms it.

## Next step

**Slices 3 and 4** (in progress): code and tests done for both; what's left needs a real call. The redeploy below also puts Slice 4 on the phone (the voice server now generates slots at startup and migrates to `0002`). Then Slice 5, once the user agrees to start it with these real calls still open. In order:
1. With the user's go-ahead, rebuild and restart the voice container so the deployed server runs the engine instead of the Slice 1 echo: `docker compose up -d --build voice` (cloudflared keeps running, so the tunnel address stays the same; check with `pnpm tunnel:url`).
2. Real call (needs real call): give name, phone, email and matter; after hang-up check the `leads` row and `call_turns` within 5 s; interrupt the AI once mid-sentence and check the stored turn equals what was heard and the voice log shows `engine: caller interrupted`; check the voice log has `relay: first text` per turn and `relay: call latency` (p50/p90) at the end.
3. Booking call (needs real call, Slice 4): ask for a consultation; the AI offers 2-3 times in Eastern time, books only after you accept one, and says the day and time back. Then check the `consultations` row, `calls.outcome = booked` and an open `confirm_consultation` task with no note. Hang up during the confirmation on a second call and check the task note says "caller may not have heard the confirmation".
4. On those calls, watch for: the closing line being cut off by `end` (the wait is an estimate, `estimateSpeechMs` in `packages/core/src/engine/speech.ts`, about 15 characters a second); whether `utteranceUntilInterrupt` covers everything since the caller's last turn or only the current message (both are handled; note which one); the Slice 1 checks still open (`signatureUrlForm`, `/connect-action` not rejected).

**Slice 1** is still open on its real-call criteria. The Slice 3 real call above covers them too (greeting heard, `calls` row, signed call accepted through the tunnel), except the echo, which is replaced by the engine.

## Prerequisites (owner: user, needed before Day 1)

| Item | Status |
|---|---|
| Upgraded Twilio account, voice number, ConversationRelay enabled | ready (user confirmed 2026-12-09) |
| Anthropic API key | ready (user confirmed 2026-12-09) |
| Cloudflare domain with a named tunnel | **deferred**: quick tunnel used until the Day 3 demo runs (see `DECISIONS.md`) |
| Approval to expose `voice.<domain>` from the workstation | ready (user confirmed 2026-12-09) |
| Fictional firm name | ready: **Gavelhead** |

## Slices

| Slice | Status | Notes |
|---|---|---|
| 1 Skeleton that runs and deploys | in progress | Code and local checks done; real-call criteria "needs real call". Quick tunnel instead of `voice.<domain>`. |
| 2 Conversation engine and simulator | done | `pnpm test` with Postgres (repeat callers). Scenarios on `claude-sonnet-5-5`: 15/15 runs passed (every scenario 3/3, so the intake criterion holds 3 of 3; no first reply repeated the greeting; 167/167 requests read the cache). Model check done: Sonnet kept, Haiku 8/15 (see `DECISIONS.md`). |
| 3 Engine on the phone | in progress | Relay bridged to the engine: streaming with `last` on each response's final token, filler before slow tools, interrupt abort and "caller heard only" note, heard-tracking after tool results, `end` after the closing line, per-turn and per-call latency log. Tests pass (recorded `interrupt`, mid-stream and after-stream). Real-call criteria "needs real call"; deployed server still runs the echo build. |
| 4 Consultation booking | in progress | Slots from config (30 min, 2 attorneys, 14 days, 2 h notice), generated at voice startup and daily. `get_available_slots` offers the next 3 distinct times; `book_consultation` books in one transaction (`FOR UPDATE SKIP LOCKED` plus unique `consultations.slot_id`, one booking per call), raises the outcome to `booked`, creates a `confirm_consultation` task. Tests pass: DST and closed dates, concurrent bookings (1 and 2 attorneys), hang-up and interrupt note. Scenarios 3/3 each. Real-phone criterion "needs real call". |
| 5 Callbacks, escalation, closing line, outcomes | not started | |
| 6 Consent objection | not started | |
| 7 Failure paths | not started | |
| 8 Post-call summary | not started | |
| 9 Staff dashboard | not started | |
| 10 Demo hardening | not started | |

## Cuts taken

None.

## Open questions and blockers

- Day 1 checkpoint missed (no real call completed intake). `TASKS.md` says to take cuts 1-2: cut 1 (Haiku comparison) is moot since it already ran; cut 2 (calls list page in Slice 9) is waiting for the user's go-ahead before it is recorded in `DECISIONS.md`.
- Commit `335df47` added a `TWILIO_SKIP_SIGNATURE=1` bypass of the signature check (off unless set). `AGENTS.md` forbids a bypass and signature checks are on the never-cut list. Needs the user's decision; at the latest it must be removed before the demo.

- No phone available to place the Slice 1 test call yet (user choosing an option). Slice 3's acceptance needs the same real call.
- Cloudflare domain name not known yet; needed for `PUBLIC_VOICE_HOST` and the `wss://` relay URL.

## Session log

Newest first. One entry per session: date, slice, what was verified (commands run and results), and what's left.

- 2026-12-10: Slice 4 started on the user's request (Slice 3 still waits for its real call). Built: firm config `slotMinutes` 30, `consultingAttorneys` 2, `slotDaysAhead` 14, `minNoticeMinutes` 120; clock helpers (`zonedTimeToUtc`, `spokenSlot`, no new dependency); migration `0002_slots_consultations_tasks` (`slots` unique on start + attorney, `consultations` unique on slot and on call, `tasks` with type, urgent, status, note, done by/at); `db/booking.ts` (generator, `openTimes`, `bookConsultation`, `raiseOutcome` with the SPEC precedence, `noteUnheardConfirmation`); real handlers for `get_available_slots` and `book_consultation` (names and schemas unchanged, system prompt unchanged); `ToolContext.now`; the session tracks the reply after a successful booking and, at `finish()`, notes the task unless that reply was heard in full (call ended, interrupted, or no reply yet all get the note). Voice server generates slots at startup and every 24 h; the simulator and scenario harness generate them for the scenario's time. Two scenarios: `booking-accepts-time`, `booking-not-accepted`. Bug found by the concurrency test (failed 1 of 3 full runs): a booking that lost the race with `SKIP LOCKED` could offer the just-taken time back, since the winner hadn't committed yet; options now always leave out the requested time. Verified: `pnpm lint` and `pnpm typecheck` pass; `pnpm test` with `.env` loaded 77/77 (none skipped); `booking.test.ts` 10 runs in a row green after the fix; `pnpm scenarios --only booking-accepts-time,booking-not-accepted` 6/6, first text p50 825 ms / p90 1236 ms. The five Slice 2 scenarios weren't rerun (prompt unchanged; they all take a callback). Not done: real phone booking, voice container redeploy.

- 2026-12-09: Slice 2 finished after the user topped up API credits. `pnpm scenarios --only intake-personal-injury --runs 1` passed (the API accepts `between_tools`, strict tools and the cache breakpoints). `pnpm scenarios` on Sonnet: 15/15, first text p50 883 ms / p90 1368 ms over 133 requests, 167/167 requests with a cache read. `pnpm scenarios --model haiku`: 8/15 (intake-blocked-caller-id 0/3 and intake-after-hours 0/3: wrong lead phone in 3 runs, greeting repeated in the first reply in 4), p50 815 ms / p90 1355 ms. Kept Sonnet, recorded in `DECISIONS.md`. The Haiku failures weren't investigated further since Haiku isn't used. Slice 2 marked done.

- 2026-12-09: Slice 3 started on the user's request (Slice 2 still open: scenarios blocked on API credits). Built: `apps/voice/src/relay.ts` drives `CallSession` per call (turns run one at a time; a new prompt or an `interrupt` aborts the model stream; tools already started still finish). Engine changes: assistant replies are held until we know what was heard (next caller turn = all of it, `interrupted(heard)` = the part in `utteranceUntilInterrupt`, `finish()` at hang-up = full text, unknown); the next user turn starts with a `<caller_interrupted>` note ("The caller heard only: …"), explained in the system prompt; an aborted response never enters the history; `afterToolSpeech` records per tool result whether the following reply was `full`/`partial`/`none`/`call_ended` (for the Slice 4 booking note). New `speech.ts` (heard-text split, filler choice, speech-time estimate), `startCall` in core db, `writeTurn` option on the session, `ANTHROPIC_API_KEY` now required by the voice server. Twilio docs (ConversationRelay WebSocket messages, read 2026-12-09) don't document a "finished speaking" event or whether `utteranceUntilInterrupt` spans earlier messages, hence the conservative rules above and the estimated wait before `end`. Fillers are sent `interruptible: false` and are not stored as turns. Latency is prompt to first `text` sent (a filler counts; logged as `firstWasFiller`). Verified: `pnpm lint`, `pnpm typecheck` pass; `pnpm test` 60/60 with `.env` loaded (`node --env-file=.env node_modules/vitest/vitest.mjs run`). The interrupt tests were checked to fail when the heard-text storage or the note is removed. Not done: real call, redeploy of the voice container.

- 2026-12-09: Public URL checked for the Twilio webhooks: quick tunnel `https://kingston-complex-cat-lease.trycloudflare.com` (changes on cloudflared restart). From outside: `/health` 200, unsigned `/twiml` and `/call-status` 403. User to set the number's webhooks to `<url>/twiml` and `<url>/call-status` and make sure `.env` has the real `TWILIO_AUTH_TOKEN`. The deployed voice server is still the Slice 1 echo build.

- 2026-12-09: Slice 2 started on the user's go-ahead while Slice 1 waits for a phone (the `TASKS.md` fallback). Built `packages/core/src/engine` (frozen system prompt, all seven tools declared with strict Zod schemas, streaming tool loop on `claude-sonnet-5-5` with `between_tools` and effort low, append-only history, call context in the first user turn, cache breakpoints on the system prompt and the conversation), `save_intake` with the repeat-caller rules, migration `0001_leads_and_turns` (`leads`, `call_turns`, intake columns on `calls`), `pnpm sim` and `pnpm scenarios` with 5 intake scenarios. Tools not built yet are stubs (booking returns "not available", callback, escalation and consent return success without storing anything). Schema note: `calls.stated_name/phone/email` hold what the caller gave on that call, so a difference from the saved lead is kept on the call; `leads.first_call_id` lets the creating call fill the lead in. Verified: `pnpm lint` and `pnpm typecheck` pass; `pnpm test` 32 passed, 12 skipped (no `DATABASE_URL` in the agent's shell). SDK `@anthropic-ai/sdk` 1.18.0.

- 2026-12-09: Stack running with the quick tunnel. Through the tunnel: `/health` 200, unsigned `/twiml` and `/relay` 403, and cloudflared passes the public Host header. The real call is blocked: the user has no phone to call from (options: a teammate, a laptop calling app, or Twilio Dev Phone on a second number). The Twilio webhook must point at the address from `pnpm tunnel:url`.
- 2026-12-09: Slice 1 built: pnpm workspace (core, voice, web), `calls` migration, signed `/twiml`, `/connect-action`, `/call-status` and `/relay`, echo relay, placeholder dashboard, Compose with a quick tunnel. Verified: `pnpm lint`, `pnpm typecheck` pass; `pnpm test` 20/20 with Postgres; both images build; in Compose the web page shows the call count, voice `/health` is 200 (throwaway token), and voice refuses to start without `TWILIO_AUTH_TOKEN`. Not yet run: the public tunnel and a real call. Choices: TypeScript 6.0 (typescript-eslint limit), postgres driver 4.2.0 (4.3.0 is newer than pnpm's minimum release age), and `welcomeGreetingInterruptible="none"`.
- 2026-12-09: Firm name set to Gavelhead. Cloudflare domain and tunnel turned out not to be set up yet; user given the setup steps.
- 2026-12-09: User confirmed all five prerequisites ready. Toolchain on the workstation: Node 22.23.1, pnpm 12.28.0, Docker 29.1.3, Compose 2.40.3. Port 3000 free; 5432 and 54329 taken.
- 2026-12-09: Project set up for agent handoff (README, AGENTS.md, CLAUDE.md, this file, .gitignore). No code yet.
