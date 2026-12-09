# AI Call Answering and Client Intake System: Implementation Plan

Status: proposed (revised after review). Timebox: three working days. Outcome: a working demo in which a real phone call is answered by an AI receptionist, the caller is taken through intake, a consultation or callback is booked, and staff see the result in a dashboard within seconds of hang-up.

## 1. Approach

A phone call is handled by Twilio, which does the speech-to-text and text-to-speech. Our server receives the caller's words as text over a WebSocket, asks Claude what to say next, and streams the reply back to be spoken. Claude acts through a small set of tools (save intake details, look up open slots, book, schedule a callback, escalate). Everything is written to Postgres, and a web dashboard reads from it.

```
Caller ── PSTN ── Twilio number
                    │  TwiML: <Connect action=…><ConversationRelay>
                    ▼
            Voice server (WebSocket)  ◄──► Claude (streaming + tools)
                    │
                    ▼
                Postgres  ◄──  Post-call worker (summary, urgency, next steps)
                    ▲
                    │
            Staff dashboard (Next.js)
```

### Key choices

| Decision | Choice | Why |
|---|---|---|
| Telephony and speech | Twilio ConversationRelay | One vendor for the number, STT, TTS, barge-in and transfer to a human. We write no audio code, which is what makes three days realistic. |
| Conversation model | Chosen by a Day 1 measurement. Starting point: `claude-opus-5-5` at low effort, streaming, on the Messages API with our own tool loop | We must stream tokens straight to speech and keep call data in our own store, so we host the loop. Opus 5.5 cannot turn thinking off, so it may think before the first spoken word even at low effort. Day 1 therefore compares Opus 5.5 low, `claude-sonnet-5-5` and `claude-haiku-5-5` on time to first spoken text and on the scenario tests, and we pick from the results. |
| Post-call summary | `claude-opus-5-5` with structured output | One call per finished conversation, returns a fixed JSON shape. Not latency-sensitive. |
| Language | TypeScript throughout | One language for the voice server, dashboard and shared types. |
| App | Next.js dashboard + a separate small Node WebSocket voice server | Long-lived call sockets should not live inside the web app's request handlers. |
| Hosting | Deployed on Day 1 to a host with a stable public `wss://` URL | Twilio must reach the voice server for the first real call, so deployment cannot wait for Day 3. A tunnel is the fallback for local debugging only. |
| Database | Postgres (Docker Compose locally) with Drizzle | Transactional booking, full-text search for call records. |
| Calendar | Availability slots in our own database, in the firm's timezone | A real calendar sync (Google or Outlook) is a stretch item; it does not change the caller experience in a demo. |
| Staff notification | Slack webhook or email | SMS from a new US number needs carrier registration (A2P 10DLC or toll-free verification) that is unlikely to clear in three days; unregistered messages are blocked. SMS is a stretch item. |
| Development without a phone | A text simulator that drives the same conversation engine | Lets us build and test from hour one, and run scripted scenario tests. |

## 2. How each objective is met

| # | Objective | Implementation |
|---|---|---|
| 1 | Automated call answering | Twilio number → ConversationRelay → voice server. Greeting, spoken on every call: "Thanks for calling {firmName}. I'm the firm's AI assistant, and this call is transcribed so our team can follow up. How can I help?" `{firmName}` is a config value. It names the firm, says the caller is talking to an AI assistant, and says the call is transcribed. Works 24/7; after hours, the assistant adds that the office is closed in its first reply, and the greeting stays the same. |
| 2 | Client intake | `save_intake` tool, called as details emerge: name, phone (pre-filled from caller ID and confirmed; asked for when caller ID is blocked), email (spelled back), reason, matter description. The list of fields still missing is returned in each `save_intake` result, so the system prompt never changes during a call and stays cached. |
| 3 | Classification | `practice_area` field on intake: immigration, personal injury, family, criminal defense, business, other. Set live by the model, re-checked by the post-call summary. |
| 4 | Consultation booking | `get_available_slots` and `book_consultation`. The model offers two or three times, spoken in the firm's timezone, confirms the choice aloud, and books. A unique constraint on the slot prevents double booking. |
| 5 | Callback scheduling | `schedule_callback` with preferred date, time window and who should call (attorney or admin staff). Creates a pending task. |
| 6 | Dashboard | Three pages: Overview (headline numbers and pending actions), Calls (list, search, call detail), and Work queue (leads, consultations and callbacks as one filterable table). Staff sign in; actions can be marked done. |
| 7 | Call history | Every call stored with timestamps, caller, turn-by-turn transcript, summary and outcome. Search by name, phone, text, date, practice area, outcome. Transcript storage follows the consent flag (section 4). |
| 8 | Summarization | Post-call worker produces: caller need, urgency (low, medium, high, emergency), key facts, recommended next step. Shown at the top of each call record. It runs when the call's WebSocket closes, with Twilio's call-status callback as a backstop for dropped sockets; it is keyed on the call ID so it runs once. |
| 9 | Human escalation | `escalate_to_human` tool plus fixed rules (section 4). During office hours the server ends the ConversationRelay session with handoff data, and the `<Connect>` action URL returns a `<Dial>` to the staff line. If staff do not answer within the dial timeout, or it is after hours, the caller is told someone will call back, an urgent task is created, and staff are notified by Slack or email. Notifications carry the caller's name and number and a link, not matter details. |
| 10 | Analytics | Five headline numbers with a date-range filter: total calls, consultations booked, callbacks scheduled, booking conversion rate, escalation rate. Calls by practice area, calls by hour and average duration are stretch items. |

## 3. Data model

- `calls`: Twilio call ID, start and end time, caller number (nullable for blocked caller ID), outcome (booked, callback, escalated, info only, abandoned), consent flag, lead reference.
- `call_turns`: call, speaker, text, timestamp. An assistant turn the caller interrupted is stored as what was actually spoken.
- `leads`: name, phone, email, practice area, matter description, status. A repeat caller from the same phone number is attached to the existing lead.
- `call_summaries`: call, need, urgency, key facts, next step.
- `slots` and `consultations`: availability and bookings, one booking per slot. Times stored in UTC; the firm's timezone is a config value.
- `callbacks`: lead, requested time window, target role, status.
- `tasks`: pending actions for staff (callback due, escalation, follow-up), with status and assignee.
- `staff_users`: dashboard sign-in.

Conversion rate is defined as consultations booked divided by calls from prospective clients (calls that reached intake), so wrong numbers and hang-ups do not distort it.

## 4. Guardrails

**No legal advice.** The system prompt limits the assistant to intake, scheduling and general firm information (hours, location, practice areas). It does not assess the merits of a case, quote fees beyond the firm's configured consultation-fee statement, predict outcomes, state deadlines, or say the firm will take the matter. When asked, it says an attorney can address that in the consultation.

**Escalation triggers.** The assistant hands off when the caller:
- is in immediate danger (it tells them to call 911 first);
- is detained, in custody, or has a hearing or deadline within a few days;
- is an existing client, opposing party, court or another attorney;
- is distressed, asks for a person, or is not being understood after two attempts.

**Consent.** The greeting (section 2, objective 1) discloses the AI and the transcription. It is sent as ConversationRelay's welcome greeting, so the caller hears it before the model runs. If the caller objects, the call continues with transcript storage off and only the intake fields and summary are kept. The wording must say the conversation is "not saved", not that it is "not processed": the caller's speech still passes through Twilio's speech recognition and the model in order to hold the conversation. The exact wording and retention period are the firm's call; they are config values.

**Interruptions.** When the caller talks over the assistant, Twilio reports how much was spoken. The conversation history is cut to that point, so the model never assumes the caller heard something they did not.

**Model failures.** A model error, a timeout, or a declined reply (`stop_reason: "refusal"`, which arrives as a normal response) all take the same path: the caller hears "someone from the office will call you back" and a task is created. Server-side fallbacks are enabled so a declined reply is retried on another model before that path is taken; this applies to Opus 5.5 and Sonnet 5.5, not Haiku 5.5.

**Data handling.** Secrets in environment variables only, Twilio signatures verified on both the webhook and the WebSocket connection, dashboard behind sign-in, demo data synthetic. No real client data in the repository.

**Quality check.** About 15 scripted scenarios run through the text simulator. Tool calls, practice area, booking state and escalation are asserted directly against the database. Every scenario also checks that the first assistant turn is the exact greeting with the configured firm name. "No advice given when the caller pushes for it" is graded by a separate model call against a short rubric, and those transcripts are read by a person before the demo.

## 5. Three-day schedule

### Day 1: a deployed call that talks and remembers
1. Project scaffold, README, Docker Compose Postgres, schema and migrations, seed data (slots, staff user).
2. Conversation engine: system prompt, tool definitions, streaming tool loop, per-call state.
3. Text simulator and the first scenario tests.
4. Deploy the voice server and database to the chosen host; confirm the public `wss://` URL.
5. Twilio: number, TwiML endpoint, ConversationRelay WebSocket, interruption handling with history cut to what was spoken. Confirm the current message format against Twilio's docs before coding.
6. Model comparison: time to first spoken text and scenario results for the three candidates, through the simulator and then on a real call. Settle the model and effort.

End of day: a real call to the deployed server completes intake and the data is in the database.

### Day 2: booking, callbacks, escalation, summaries, error paths
1. Slot lookup and transactional booking; callback scheduling.
2. Escalation: rules, live transfer in office hours through the action URL, no-answer fallback, task plus Slack or email notification.
3. Error paths: caller silent, model error or declined reply, database error mid-call. All fall back to "we'll call you back" and a task.
4. Post-call worker: summary, urgency, next step, outcome; triggered on socket close with the status callback as backstop.
5. Consent flag wired through to storage.
6. Dashboard shell with sign-in, Calls list and call detail (transcript and summary).

End of day: all caller-facing flows, including failures, work on the phone; calls appear in the dashboard.

### Day 3: dashboard, analytics, demo
1. Work queue page with mark-done actions; Overview with pending actions.
2. Search and filters on call history.
3. Headline analytics with date range.
4. Full scenario suite and the manual read of the advice-pressure transcripts.
5. Afternoon: run the demo script end to end, fix what it finds, write the handoff notes.

End of day: the demo script runs clean three times in a row.

## 6. Risks

| Risk | Mitigation |
|---|---|
| Reply latency feels slow on the phone | Decided by the Day 1 comparison rather than assumed. Further levers in order: prompt caching with a fixed system prompt, a spoken filler while tools run, fast mode (Opus 5.5 only, at twice the price). |
| Speech recognition garbles names and emails | Spell-back confirmation; caller ID for the phone number; staff can correct in the dashboard. |
| Twilio account or number setup is slow | Done before Day 1 (section 8). A trial account plays a trial notice and only connects verified numbers, so the account must be upgraded. The text simulator keeps all other work unblocked. |
| Staff notification does not arrive | Slack or email instead of SMS, tested on Day 2. SMS added later once carrier registration clears. |
| A deploy problem surfaces late | Deployment is on Day 1 and every later call runs against the deployed server. |
| Scope creep in three days | Calendar sync, multi-language, voicemail drop, CRM export, multi-tenant, SMS and the analytics breakdowns are explicitly out. |

## 7. Out of scope for the three days

Real calendar and CRM integrations, Spanish or other languages, outbound calling, SMS notification, analytics breakdowns by practice area and hour, payment or conflict checks, multiple firms on one install, production compliance review.

## 8. Needed before Day 1

1. An upgraded (non-trial) Twilio account with a voice number, ConversationRelay enabled for the account (check Twilio's onboarding page for any terms that must be accepted in the Console), and an Anthropic API key.
2. Firm details for the demo: name, office hours and timezone, practice areas offered, consultation-fee statement, a staff number for transfers.
3. Where staff notifications go: a Slack webhook or an email address.
4. The host for the demo, chosen and accessible before Day 1 (any host that supports WebSockets and a Postgres instance).
5. Greeting wording is agreed (section 2, objective 1). Still needed: the firm name for `{firmName}` and sign-off that the greeting meets the firm's consent requirements.
6. If SMS is wanted after the demo: start A2P 10DLC or toll-free registration now.
