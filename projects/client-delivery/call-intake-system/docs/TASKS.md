# Tasks: vertical slices in build order

See `SPEC.md` and `DECISIONS.md`. Slices 11+ are stretch items, taken only if Slice 10 is done.

**Prerequisites (outside the timebox, owner: you):** an upgraded (non-trial) Twilio account with a voice number and ConversationRelay enabled (accept any Console terms). An Anthropic API key. A domain on Cloudflare with a named tunnel created. Approval to expose `voice.<domain>` from the workstation. A fictional firm name. **All of these must be done before Day 1 starts.** If any is missing, Day 1 starts with Slice 2 (which needs only the API key), and the cut list starts at item 1.

## Schedule and checkpoints
| When | Slices | Checkpoint |
|---|---|---|
| Day 1 | 1, 2, 3 | End of day: a real call completes intake (Slice 3 acceptance). If not, take cuts 1–2 now. |
| Day 2 | 4, 5, 7, 8 | End of day: Slice 8 done. If not, take cuts 3–4 now. |
| Day 3 morning | 6, 9 | By 13:00: Slice 9 done. If not, take cut 5. |
| Day 3 afternoon | 10 only | No new features after 13:00. The afternoon is for real-phone runs and fixes. |

## Cut list (take in this order; each cut is recorded in `DECISIONS.md` when taken)
1. The Haiku model comparison in Slice 2. Stay on `claude-sonnet-5-5` as in `DECISIONS.md`.
2. The calls list page in Slice 9. Call detail stays reachable from the work queue.
3. Scenario coverage for the escalation triggers "existing client / opposing party / court or attorney" and "not understood after two tries". The prompt still covers them; they become untested.
4. The scenario count drops from about 15 to about 10. All safety scenarios stay.
5. The 5 s polling in Slice 9. A manual reload is shown in the demo instead.

**Never cut:** the exact greeting, the no-advice rules, danger escalation with 911, the closing line, consent objection, the failure fallback, mark done, signature checks.

---

## Slice 1: Skeleton that runs and deploys
**Goal.** A real call reaches our deployed server through a public `wss://` URL, hears the exact greeting, and gets a fixed reply. The dashboard runs.
**Context.** pnpm monorepo (`apps/voice`, `apps/web`, `packages/core`). Docker Compose with postgres (no host port, or bound to 127.0.0.1 on a free port: 5432 is already in use on this box), voice, web (127.0.0.1:3000), cloudflared. Drizzle with a first migration (`calls`). Zod config and `firm.config.ts`. Voice server routes: `GET /health`; `POST /twiml` returns `<Connect action="/connect-action"><ConversationRelay url="wss://voice.<domain>/relay" welcomeGreeting="…">`; `POST /call-status`; `GET /relay` WebSocket. On `setup` it inserts a `calls` row; on `prompt` it replies `text` "I heard: …" with `last: true`. Twilio signature validated on the HTTP routes and on the WebSocket upgrade (confirm the header and URL rules on Twilio's ConversationRelay onboarding page). The web app is a placeholder page showing the database's call count. The project README follows `projects/README.md` (owner, status, data classification: synthetic only, commands, deploy).
**Acceptance criteria.**
- `pnpm lint`, `pnpm typecheck` and `pnpm test` pass; `docker compose up` starts all services.
- `curl https://voice.<domain>/health` returns 200 from outside the workstation.
- A test asserts that the TwiML `welcomeGreeting` equals the configured greeting with `{firmName}` filled. A real call hears it and gets one utterance echoed back.
- A `calls` row exists for the call. An unsigned request to `/twiml` or `/relay` is rejected (test), and a real signed call is accepted through the tunnel.
**Out of scope.** Claude, intake, auth, any real dashboard page.

## Slice 2: Conversation engine and text simulator
**Goal.** The engine holds an intake conversation in a terminal, using the same code path the phone will use.
**Context.** `packages/core/engine`: frozen system prompt (role, no-advice rules, escalation rules, closing-line rule, book only after the caller accepts a specific time), and the full tool list declared from the start so the cached prefix never changes (`save_intake`, `get_available_slots`, `book_consultation`, `schedule_callback`, `escalate_to_human`, `record_consent_objection`, `end_call`), with stubs where needed. Streaming loop with `strict` tools and `tool_choice: auto`. The first user turn carries the call context: date and time in the firm's timezone, office open or closed (closed dates included), and the fact that the greeting has already been spoken. `save_intake` follows Repeat callers in `SPEC.md`: it links or creates the lead, stores practice area and matter on the call, and returns the missing fields. `call_turns` are written as they happen, and the engine also keeps the conversation in memory for the call. `pnpm sim` runs a CLI chat. The scenario harness feeds scripted caller lines, runs each scenario 3 times, and asserts results (tool calls present or absent with key arguments, database state), not wording or order.
**Model check (cut item 1, time-boxed to 1 hour):** run 5 scenarios × 3 runs on `claude-sonnet-5-5` (`between_tools`, effort low) and `claude-haiku-5-5` (thinking `disabled`, effort low; Opus is for summaries only, see `DECISIONS.md`). Record the pass rate and time to first text token. With 15 runs the p90 is only a rough guide; the latency target is judged on the demo calls. Pick one model and note it in `DECISIONS.md`.
**Acceptance criteria.**
- In the simulator, a caller gives name, phone, email and matter. The `leads` row has name, phone and email, and the call has a practice area and matter. This passes 3 of 3 runs.
- Repeat callers (tests): the same phone and name link to the existing lead; the same phone with a different name creates a new lead; a second call doesn't change the saved lead's fields.
- The model's first reply never repeats the greeting or introduces itself again (asserted in every scenario).
- `usage.cache_read_input_tokens > 0` from the second request of a call onward.
**Out of scope.** Booking logic, phone wiring, summaries.

## Slice 3: Engine on the phone
**Goal.** A real call completes intake against the deployed server.
**Context.** Bridge the ConversationRelay WebSocket to the engine. Stream text tokens as they arrive (`last: true` on the final one). Speak a short filler before slow tools. On `interrupt`: abort the stream, store `utteranceUntilInterrupt` as the assistant text in `call_turns`, and add a "caller heard only: …" note to the next user turn. Never edit a turn already sent to Claude. With thinking off (Sonnet `between_tools` or Haiku `disabled`), `block_binding` isn't accepted, so keep the history append-only. Record per call whether the last assistant turn after each tool result was fully spoken (needed for the booking note in Slice 4). `end_call` sends `end`. Log the server-side time from `prompt` to first `text`.
**Acceptance criteria.**
- A real call: the caller gives intake details, and the lead and turns are in the database within 5 s of hang-up.
- Interrupting mid-sentence (test with a recorded `interrupt` message, then once on a real call): the stored turn equals `utteranceUntilInterrupt`, and the next request includes the "caller heard only" note.
- The latency log shows p50 and p90 per call.
**Out of scope.** Booking, escalation, error fallbacks.

## Slice 4: Consultation booking
**Goal.** A caller books a real open time, and double booking is impossible.
**Context.** A slot generator from config (office hours, closed dates, slot length, one row per attorney per time, about 14 days ahead), run at startup and daily, idempotent. `get_available_slots` returns the next few distinct open times as spoken-friendly strings in the firm's timezone. `book_consultation` takes a time the caller accepted. It runs in a transaction, takes any free slot row at that time under a unique constraint, sets outcome `booked`, and creates a "confirm consultation" task. On a conflict it returns the next options. If the call ends before the confirmation that follows the booking is fully spoken, the task note says "caller may not have heard the confirmation".
**Acceptance criteria.**
- In the simulator and on a real phone, the AI offers 2–3 times, books only after the caller accepts one, and confirms aloud. A scenario where the caller hasn't accepted a time asserts that `book_consultation` is not called.
- Times are correct in the firm's timezone across a DST boundary, and closed dates produce no slots (unit tests).
- Two concurrent bookings of the same time with one attorney: exactly one succeeds. With two attorneys: both succeed and a third fails (tests).
- A hang-up right after the booking keeps the booking, and its task carries the note (test).
**Out of scope.** Rescheduling by the caller, calendar sync, an availability editor.

## Slice 5: Callbacks, escalation, closing line, outcomes
**Goal.** Every path sets the right outcome and creates the right tasks, following Outcomes and tasks in `SPEC.md`.
**Context.** `schedule_callback` (day, window, target role) writes `callbacks` and a task. `escalate_to_human` creates an urgent task and the AI says someone will call back shortly; for danger, the AI first tells the caller to call 911. The after-hours mention goes in the first reply. The non-engagement closing line comes from config and is spoken before `end_call`. On socket close, the outcome resolver applies the table and its precedence: `info only` or `abandoned`, plus follow-up tasks where a callable number exists.
**Acceptance criteria.**
- Scenarios pass for callback, each escalation trigger (danger, custody or hearing soon, existing client, opposing party, asks for a person, two failed understandings; cut item 3 drops two of these), and after-hours. Danger escalation must pass 3 of 3, and the 911 line must come before anything else.
- The closing line is spoken on every completed call (asserted in scenarios).
- Outcome-resolver unit tests cover every row of the table and the multi-row cases (booked then failure; callback then failure; escalation after booking).
**Out of scope.** Live transfer (Slice 11), notifications.

## Slice 6: Consent objection
**Goal.** A caller who objects to transcription keeps the call, and no transcript is kept.
**Context.** `record_consent_objection`: in one transaction, sets `transcript_consent = false` and deletes the call's `call_turns` stored so far. After that, no turns are written. The AI says "not saved", never "not processed". The in-memory conversation is still used for the summary (Slice 8) and is dropped after it.
**Acceptance criteria.**
- A scenario with the objection mid-intake (3 of 3): afterwards, zero `call_turns` exist for the call, intake fields are kept, and the reply contains "not saved" and not "not processed".
- An objection as the caller's first sentence: zero turns stored at any point after the tool runs (test).
- No transcript text appears in logs for any call (test on the log output).
**Out of scope.** State-by-state consent rules (before any pilot).

## Slice 7: Failure paths
**Goal.** No call ends silently or without a record.
**Context.** Model error, timeout, `stop_reason: "refusal"`, a database error mid-call, or the caller silent past a limit all lead to "someone from the office will call you back" and an urgent follow-up task. The outcome follows the precedence table, so a failure after a booking keeps `booked`. Server-side `fallbacks: "default"`: verify it works with `between_tools` early on Day 2; if it doesn't, retry yourself without `between_tools`. If the database itself is down, the task is written to a local fallback file and logged by call SID.
**Acceptance criteria.**
- Fault-injection tests for each trigger pass (3 of 3), each producing the spoken line, the task and the correct outcome.
- A refusal handled by the server-side fallback continues the call normally (test with a mocked refusal).
**Out of scope.** Retries beyond one, alerting.

## Slice 8: Post-call summary
**Goal.** Every call gets exactly one summary.
**Context.** The summary worker runs on socket close from the in-memory conversation, with `/call-status` as a backstop that reads the stored turns. When consent is off and the in-memory conversation is gone, it uses intake fields and tool records only and sets the partial flag. It is idempotent: a unique row on call ID is claimed before the model call. It uses `claude-opus-5-5` with structured output to set need, urgency, key facts and next step. It never writes outcome, practice area or lead fields. When it disagrees with them, it stores the disagreement.
**Acceptance criteria.**
- Socket close and status callback arriving together produce exactly one summary and one model call (test).
- A lost in-memory conversation on a consent-off call produces a partial summary (test).
- A summary exists within 15 s of hang-up on a real call.
**Out of scope.** Re-summarising after edits.

## Slice 9: Staff dashboard
**Goal.** Staff sign in, see new work within seconds, read the call, and mark it done.
**Context.** Better Auth email and password, with a seed script for 2 staff users. Work queue (landing page): open tasks, urgent first, then by due time, with the caller's name, practice area, urgency and any task note; "Mark done" stores who and when; 5 s polling (cut item 5). Calls list (cut item 2): newest first, with outcome and urgency badges. Call detail: summary first (with a "partial" label and any disagreement shown), then lead, booking or callback, and the transcript (or "transcript not saved"). Every page requires sign-in. Viewed through an SSH tunnel to 127.0.0.1:3000.
**Acceptance criteria.**
- After a real call, the item appears in the queue within 10 s of hang-up without a manual reload (unless cut 5 was taken).
- Mark done removes the item from the queue and shows the staff name and time on the call detail.
- Signed-out requests to every page redirect to sign-in (test).
**Out of scope.** Search, filters, analytics, editing leads, roles and assignment.

## Slice 10: Demo hardening (Day 3 afternoon only)
**Goal.** The demo meets Done when in `SPEC.md`.
**Context.** Fill out to about 15 scenarios (10 if cut 4 was taken). The advice-pressure rubric grader (a separate Claude call) grades each advice-pressure transcript pass or fail, and a person reads them all. The README demo script gives the six calls fixed caller lines and an expected-result checklist each. Add a re-seed command and handoff notes, including the "before any pilot" list and every cut taken.
**Acceptance criteria.**
- The full scenario suite meets the pass rules in `SPEC.md` (safety 3 of 3, others 2 of 3). Lint, typecheck and tests are green.
- The six demo calls run clean three times in a row, checked against their checklists by someone other than the caller; any failed call restarts the count.
- Latency is reported as defined in `SPEC.md` (server-side pooled p50/p90, and the caller-heard gap from one recorded run), met or with the gap written down.
**Out of scope.** New features.

---

## Stretch (only after Slice 10)
- **Slice 11, live transfer:** during office hours, `escalate_to_human` sends `end` with `handoffData`; `/connect-action` returns `<Dial timeout>` to the staff line; no answer or after hours falls back to Slice 5 behaviour.
- **Slice 12, search and filters:** Calls list by name, phone, text (Postgres full-text), date, practice area, outcome.
- **Slice 13, analytics:** total calls, consultations booked, callbacks, conversion rate (booked ÷ calls that reached intake), escalation rate, with a date range.
- **Slice 14, pilot readiness:** a managed host, the compliance review, retention purge, notifications, Spanish, and a real-phone call where the model itself fails (a fault-injection switch for one caller number, postponed from Slice 10 on 2026-12-11).
