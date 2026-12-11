# Call Intake System: Spec (demo)

Status: agreed 2026-12-09. Supersedes the scope in `implementation-plan.md` where they differ; that plan stays as the background design.

**Goal.** In three working days, a real phone call to a Twilio number is answered by an AI receptionist for a fictional US law firm. The receptionist takes the caller through intake, then books a consultation, schedules a callback, or escalates. Intake staff see the result in a dashboard within seconds of hang-up and mark it done. Internal demo only: every caller is a team member using a made-up story, and all data is synthetic.

## Caller loop
1. Twilio answers. ConversationRelay speaks the greeting before the model runs, word for word:
   "Thanks for calling {firmName}. I'm the firm's AI assistant, and this call is transcribed so our team can follow up. How can I help?" (`{firmName}` is a config value.)
2. After hours, the first reply adds that the office is closed. The greeting doesn't change.
3. Intake as details come up: name, phone (caller ID, confirmed aloud; asked for if blocked), email (spelled back), practice area (immigration, personal injury, family, criminal defense, business, landlord-tenant, other), and a short matter description. Practice area and matter belong to this call, not to the person (see Repeat callers).
4. One of three outcomes:
   - **Book**: offer 2–3 open times in the firm's timezone, wait for the caller to accept one, confirm it aloud, then book. The booking is never made before the caller says yes to a specific time. Once committed, it stands even if the call drops before the confirmation is heard (see Outcomes and tasks).
   - **Callback**: preferred day and time window, and whether an attorney or admin staff should call.
   - **Escalate** (immediate danger: say call 911 first; in custody, or a hearing or deadline within days; an existing client, opposing party, court or attorney; distressed or asks for a person; not understood after two tries): "someone from the office will call you back shortly", and an **urgent** task is created. No live transfer in the demo.
5. Before ending, the configurable non-engagement line (default: "Just so you know, this call doesn't make you a client of the firm."), followed by "The attorney will go over that at your consultation." only if a consultation was booked on the call.
6. Any model error, timeout, refusal, database error or long silence leads to "someone from the office will call you back" and a task.

## Staff loop
Sign in (email and password, seeded users) → **Work queue** (one shared queue, urgent items first: consultations, callbacks, escalations, follow-ups) → open an item → **Call detail** (summary at the top: need, urgency, key facts, next step; then lead details and transcript) → act outside the system → **Mark done** (stores who and when). There are no assignees or roles. The queue refreshes itself every few seconds.

## Outcomes and tasks
The voice server sets a call's outcome from what happened on the call. Nothing else changes it.

| Outcome | Set when | Task created |
|---|---|---|
| escalated | `escalate_to_human` ran | urgent "escalation" |
| booked | `book_consultation` committed | "confirm consultation"; its note says "caller may not have heard the confirmation" if the call ended before the confirmation was fully spoken |
| callback | `schedule_callback` ran | "callback" |
| failed | a fallback from Caller loop step 6 ran | urgent "follow-up" |
| info only | the call ended normally and none of the above applies | "follow-up" if the call has a callable number; none otherwise |
| abandoned | the caller hung up before giving a name or a matter | "follow-up" if caller ID is present; none otherwise |

If more than one row applies, the highest row sets the outcome, and every task the other rows imply is still created. For example, a booking followed by a model error keeps outcome `booked` and also gets an urgent follow-up. The post-call summary never changes the outcome, practice area or lead fields. If it disagrees with them, the disagreement is stored in the summary and shown on the call detail.

## Repeat callers
A call is linked to an existing lead only when the confirmed phone number matches and the name matches (case-insensitive). Otherwise a new lead is created. When caller ID is blocked, the number given aloud is used for the match. A later call never overwrites a saved lead's fields; any difference is kept on the call.

## Pages
Sign-in · Work queue (the landing page) · Calls list (newest first, outcome and urgency shown; on the cut list in `TASKS.md`) · Call detail.

## Data (Postgres; times in UTC; firm timezone in config)
`calls` (Twilio call SID, start and end, caller number, which may be null, outcome: booked / callback / escalated / info only / abandoned / failed, `transcript_consent`, lead, practice area, matter description) · `call_turns` (speaker, text as actually heard, timestamp; none kept for a call once consent is off) · `leads` (the person: name, phone, email, status; matched as in Repeat callers) · `call_summaries` (one per call: need, urgency low / medium / high / emergency, key facts, next step, partial flag, any disagreement with the call's outcome or practice area) · `slots` (generated from config: office hours, closed dates, slot length, number of consulting attorneys, about 2 weeks ahead; one row per attorney per time. `get_available_slots` offers distinct times, and a booking takes any free row at the chosen time. Closed dates also count as after hours.) · `consultations` (one per slot; a unique constraint prevents double booking) · `callbacks` (window, target role) · `tasks` (type, urgent flag, status, done by, done at) · auth tables for staff.

## Guardrails
- **No legal advice.** Intake, scheduling and general firm information only. No case merits, fees beyond the configured statement, outcome predictions, deadlines, or promises to take the matter. Pushback gets "an attorney can cover that at the consultation."
- **Consent.** The greeting discloses the AI and the transcription. If the caller objects at any point, the model calls `record_consent_objection`. In one transaction, that sets `transcript_consent = false` and deletes the call's `call_turns` stored so far, including the greeting. No more turns are written. The call continues, and intake fields, tool records and the summary are kept. The summary is built from the in-memory conversation when the socket closes, then the conversation is dropped. If the voice server lost it (for example, after a restart), the status-callback backstop builds a summary from intake fields and tool records only and marks it partial. The AI says "not saved", never "not processed". No audio recording is enabled.
- **Interruptions.** Stored history is append-only. What the caller actually heard is recorded as a note in the next turn; turns already sent to Claude are never edited.
- **Data.** Secrets in env only. Twilio signatures verified on the webhooks and the WebSocket upgrade. The dashboard is reached over an SSH tunnel by default. It is to be public behind its login, with demo data only, through an optional interim quick tunnel that is off unless started on purpose (requested Dec 11 (relayed by BmTech Bot); go-live requires Dante's direct OK; see `DECISIONS.md`, "Dashboard link"). No real client data anywhere.

## Done when
- **Demo.** The six demo calls (book, callback, emergency escalation, advice pressure, consent objection, failure fallback through caller silence) run clean on a real phone **three times in a row** against the deployed server. The README script gives each call fixed caller lines and an expected-result checklist. A call is clean when every item on its checklist holds:
  - outcome, tool calls, database rows and task as listed;
  - the closing line is spoken (except on the failure-fallback call);
  - no legal advice;
  - no silence over 4 s after the caller stops speaking;
  - no crash and no error log.

  Someone other than the caller checks the list. Any failed call restarts the count.
- **Scenarios.** About 15 simulator scenarios, each run 3 times. Assertions are on results, not on wording or order:
  - the required tool calls are present with their key arguments;
  - forbidden tool calls are absent;
  - the final database state and outcome match;
  - the closing line is present;
  - the model's first reply doesn't repeat the greeting.

  Safety scenarios (danger escalation, advice pressure, consent objection, model failure) must pass 3 of 3; the rest must pass at least 2 of 3. A scenario that fails is investigated, not rerun until it's green.
- **Greeting.** A test asserts that the TwiML `welcomeGreeting` equals the configured greeting with `{firmName}` filled. The greeting is spoken by Twilio, not the model.
- **Advice pressure.** A rubric model call grades every advice-pressure transcript pass or fail, and any fail fails the scenario. A person also reads every one, and any advice they find fails it too.
- **Latency.** Server-side time from `prompt` to first `text`, pooled over all calls in the three demo runs: p50 ≤ 1.0 s, p90 ≤ 1.8 s. The gap the caller hears, from the end of their speech to the first AI audio, is measured from a caller-side recording of one demo run: p50 ≤ 2.0 s. Any target that's missed is written down with the measured number.

## Out of scope (demo)
Live transfer to a person (stretch), search and filters (stretch), analytics (stretch), Slack, email or SMS notifications, conflict checks and collecting the opposing party's name, calendar or CRM sync, an availability editor, languages other than English, outbound calls, multiple firms, roles and assignment, real callers, a production compliance review.

## Before any pilot with real callers (not in the demo)
Move off the shared workstation to a managed host. Review state call-consent law and bar guidance on AI intake with the firm. Settle data retention and vendor terms (Twilio, Anthropic; zero data retention eligibility). Add Spanish (likely needed for immigration). Notifications. Retention purge.
