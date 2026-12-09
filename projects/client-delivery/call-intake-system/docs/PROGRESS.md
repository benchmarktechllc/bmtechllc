# Progress and handoff

The single source of truth for where the build stands. Every agent updates this file before ending a session. Keep entries short and factual. Statuses: `not started`, `in progress`, `done`, `blocked`, `cut`. A criterion that needs a real phone call stays "needs real call" until a person confirms it.

## Next step

Finish **Slice 1**. The code is done and tested locally. These remaining criteria need the user:
1. Put `TWILIO_AUTH_TOKEN` in `.env` (user only; never paste it in chat).
2. With the user's go-ahead, `docker compose up -d` (this starts the public quick tunnel), then `pnpm tunnel:url`.
3. User sets the Twilio number's webhooks to `<url>/twiml` and `<url>/call-status`.
4. Check: `curl <url>/health` returns 200 from outside the workstation; a real call hears the exact greeting and gets one utterance echoed; a `calls` row exists; the voice log shows `relay upgrade accepted` with `signatureUrlForm` (record whether Twilio signs the `wss` or the `https` form, then drop the other in `apps/voice/src/signature.ts`); and check the `/connect-action` callback isn't rejected (the docs only show it as JSON, but our check expects form-encoded).

Then Slice 2.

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

- No phone available to place the Slice 1 test call yet (user choosing an option).
- Cloudflare domain name not known yet; needed for `PUBLIC_VOICE_HOST` and the `wss://` relay URL.

## Session log

Newest first. One entry per session: date, slice, what was verified (commands run and results), and what's left.

- 2026-12-09: Stack running with the quick tunnel. Through the tunnel: `/health` 200, unsigned `/twiml` and `/relay` 403, and cloudflared passes the public Host header. The real call is blocked: the user has no phone to call from (options: a teammate, a laptop calling app, or Twilio Dev Phone on a second number). The Twilio webhook must point at the address from `pnpm tunnel:url`.
- 2026-12-09: Slice 1 built: pnpm workspace (core, voice, web), `calls` migration, signed `/twiml`, `/connect-action`, `/call-status` and `/relay`, echo relay, placeholder dashboard, Compose with a quick tunnel. Verified: `pnpm lint`, `pnpm typecheck` pass; `pnpm test` 20/20 with Postgres; both images build; in Compose the web page shows the call count, voice `/health` is 200 (throwaway token), and voice refuses to start without `TWILIO_AUTH_TOKEN`. Not yet run: the public tunnel and a real call. Choices: TypeScript 6.0 (typescript-eslint limit), postgres driver 4.2.0 (4.3.0 is newer than pnpm's minimum release age), and `welcomeGreetingInterruptible="none"`.
- 2026-12-09: Firm name set to Gavelhead. Cloudflare domain and tunnel turned out not to be set up yet; user given the setup steps.
- 2026-12-09: User confirmed all five prerequisites ready. Toolchain on the workstation: Node 22.23.1, pnpm 12.28.0, Docker 29.1.3, Compose 2.40.3. Port 3000 free; 5432 and 54329 taken.
- 2026-12-09: Project set up for agent handoff (README, AGENTS.md, CLAUDE.md, this file, .gitignore). No code yet.
