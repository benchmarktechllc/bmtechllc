# Progress and handoff

The single source of truth for where the build stands. Every agent updates this file before ending a session. Keep entries short and factual. Statuses: `not started`, `in progress`, `done`, `blocked`, `cut`. A criterion that needs a real phone call stays "needs real call" until a person confirms it.

## Next step

Confirm the prerequisites below with the user. Then start **Slice 1** (`docs/TASKS.md`). If the Twilio, tunnel or domain items aren't ready, start with **Slice 2** (it needs only the Anthropic API key) and record that here.

## Prerequisites (owner: user, needed before Day 1)

| Item | Status |
|---|---|
| Upgraded Twilio account, voice number, ConversationRelay enabled | unconfirmed |
| Anthropic API key | unconfirmed |
| Cloudflare domain with a named tunnel | unconfirmed |
| Approval to expose `voice.<domain>` from the workstation | unconfirmed |
| Fictional firm name | unconfirmed |

## Slices

| Slice | Status | Notes |
|---|---|---|
| 1 Skeleton that runs and deploys | not started | |
| 2 Conversation engine and simulator | not started | |
| 3 Engine on the phone | not started | |
| 4 Consultation booking | not started | |
| 5 Callbacks, escalation, closing line, outcomes | not started | |
| 6 Consent objection | not started | |
| 7 Failure paths | not started | |
| 8 Post-call summary | not started | |
| 9 Staff dashboard | not started | |
| 10 Demo hardening | not started | |

## Cuts taken

None.

## Open questions and blockers

None yet.

## Session log

Newest first. One entry per session: date, slice, what was verified (commands run and results), and what's left.

- 2026-12-09: Project set up for agent handoff (README, AGENTS.md, CLAUDE.md, this file, .gitignore). No code yet.
