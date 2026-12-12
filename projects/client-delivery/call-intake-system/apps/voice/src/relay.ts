import type { FastifyBaseLogger } from "fastify";
import {
  errorFields,
  estimateSpeechMs,
  type CallSession,
  fillerFor,
  type EngineLog,
  type FailureReason,
  type TurnHooks,
  type TurnResult,
} from "@intake/core/engine";
import { greeting } from "@intake/core/greeting";
import type { WebSocket } from "ws";
import type { CallStore, SummaryJobs } from "./app";

type Inbound =
  | { type: "setup"; callSid: string; from?: string }
  | { type: "prompt"; voicePrompt: string; last?: boolean }
  | { type: "interrupt"; utteranceUntilInterrupt?: string; durationUntilInterruptMs?: number }
  | { type: "dtmf" }
  | { type: "error"; description?: string }
  | { type: string };

/** The part of CallSession the phone bridge drives. */
export interface PhoneSession {
  readonly ended: boolean;
  /** The in-memory conversation, read by the post-call summary. */
  readonly messages: CallSession["messages"];
  start(): Promise<void>;
  handleCallerTurn(text: string, hooks: TurnHooks): Promise<TurnResult>;
  interrupted(heard: string): void;
  /** Runs the failure fallback; returns the line to speak, or null if the call already ended. */
  fail(reason: FailureReason): string | null;
  finish(): Promise<void>;
}

export type SessionFactory = (input: {
  callId: string;
  callSid: string;
  callerNumber: string | null;
  log: EngineLog;
}) => PhoneSession;

export interface RelayDeps {
  store: CallStore;
  openSession: SessionFactory;
  /** How long to let the closing reply play before sending `end`. */
  speechMs?: (text: string) => number;
  /** Caller silence, after our last words have had time to play, that ends the call. */
  silenceMs?: number;
  /** How long a held token waits for a successor before it is sent (last: false). */
  holdMs?: number;
  /** Post-call summary, run when the socket closes. */
  summaries?: SummaryJobs;
  /**
   * Call SIDs whose relay is open or still finishing. The status callback
   * leaves these to the relay, which still has the conversation.
   */
  live?: Set<string>;
}

/** Default wait before a held token is sent without its successor. */
export const HOLD_MS = 150;

/** Default caller silence before the failure fallback ends the call. */
export const SILENCE_MS = 20_000;

function parse(raw: unknown): Inbound | null {
  try {
    const msg = JSON.parse(String(raw)) as unknown;
    if (msg && typeof msg === "object" && typeof (msg as { type?: unknown }).type === "string") {
      return msg as Inbound;
    }
  } catch {
    // fall through
  }
  return null;
}

/** Nearest-rank percentile of a non-empty list. */
export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1]!;
}

/**
 * Bridges one ConversationRelay WebSocket to the engine. Caller turns run one
 * at a time, in order. Transcript text is never logged.
 *
 * - Tokens stream to Twilio as they arrive; the last token of each model
 *   response carries `last: true` (one token is held back for that).
 * - Before slow tools, when the model said nothing, a short filler is spoken.
 * - `interrupt` aborts the model stream and tells the engine what was heard.
 * - `end_call` sends `end` once the closing reply has had time to play.
 * - The server-side time from a final `prompt` to the first `text` is logged
 *   per turn, with p50 and p90 for the call when it closes.
 * - A failed turn (the engine's fallback line) ends the call like `end_call`.
 * - If the caller says nothing for `silenceMs` after our words have played,
 *   the fallback line is spoken and the call ends.
 * - When the socket closes, the post-call summary runs from the in-memory
 *   conversation (the status callback is the backstop when it is gone).
 */
export function handleRelay(socket: WebSocket, deps: RelayDeps, baseLog: FastifyBaseLogger) {
  const speechMs = deps.speechMs ?? estimateSpeechMs;
  const silenceMs = deps.silenceMs ?? SILENCE_MS;
  const holdMs = deps.holdMs ?? HOLD_MS;
  let silenceTimer: NodeJS.Timeout | null = null;
  let callSid: string | null = null;
  let callId: string | null = null;
  let log = baseLog;
  let session: PhoneSession | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let current: { abort: AbortController; sent: boolean } | null = null;
  /** The next turn follows one that was cut off after text had already gone out. */
  let continuedNext = false;
  let endTimer: NodeJS.Timeout | null = null;
  let closed = false;
  const firstTextMs: number[] = [];

  const send = (msg: Record<string, unknown>) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(msg));
  };
  const enqueue = (step: () => Promise<unknown> | unknown, what: string) => {
    queue = queue.then(step).catch((err: unknown) => {
      log.error(errorFields(err), `relay: ${what} failed`);
    });
  };

  const clearSilence = () => {
    if (silenceTimer) clearTimeout(silenceTimer);
    silenceTimer = null;
  };
  /** Starts the silence clock once `spoken` has had time to play. */
  const armSilence = (spoken: string) => {
    clearSilence();
    if (closed || !session || session.ended) return;
    silenceTimer = setTimeout(() => enqueue(onSilence, "silence"), speechMs(spoken) + silenceMs);
  };
  const endAfter = (spoken: string, startedAt: number, why: string) => {
    const wait = Math.max(0, startedAt + speechMs(spoken) - performance.now());
    log.info({ endInMs: Math.round(wait) }, `relay: ending call after ${why}`);
    endTimer = setTimeout(() => send({ type: "end" }), wait);
  };
  function onSilence() {
    silenceTimer = null;
    if (!session || closed) return;
    const line = session.fail("silence");
    if (!line) return;
    log.warn({ silenceMs }, "relay: caller silent");
    send({ type: "text", token: line, last: true });
    endAfter(line, performance.now(), "fallback line");
  }

  async function runTurn(text: string, receivedAt: number) {
    if (!session || session.ended || closed) return;
    const abort = new AbortController();
    const turn = { abort, sent: false };
    current = turn;
    const continued = continuedNext;
    continuedNext = false;
    let firstAt: number | null = null;
    let firstWasFiller = false;
    let held: string | null = null;
    let holdTimer: NodeJS.Timeout | null = null;
    const clearHold = () => {
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = null;
    };
    let replyStartedAt = 0;
    /** Tokens of the current reply have gone out, so it still needs its `last: true`. */
    let started = false;
    let replyText = "";
    let turnText = "";

    const sendText = (token: string, last: boolean, extra: Record<string, unknown> = {}) => {
      if (abort.signal.aborted) return;
      if (firstAt === null) firstAt = performance.now();
      turn.sent = true;
      send({ type: "text", token, last, ...extra });
    };

    try {
      const result = await session.handleCallerTurn(text, {
        signal: abort.signal,
        ...(continued && { continued }),
        onText: (delta) => {
          clearHold();
          if (!started) {
            started = true;
            replyStartedAt = performance.now();
            replyText = "";
          }
          if (held !== null) sendText(held, false);
          held = delta;
          // Twilio needs `last` on the final token, so one is held back. If nothing
          // follows soon, send it anyway rather than let the caller wait on the next one.
          holdTimer = setTimeout(() => {
            holdTimer = null;
            if (held !== null) sendText(held, false);
            held = null;
          }, holdMs);
          replyText += delta;
          turnText += delta;
        },
        onResponseEnd: () => {
          clearHold();
          // Nothing held (the last token already went out): close the reply with a blank.
          if (held !== null) sendText(held, true);
          else if (started) sendText(" ", true);
          held = null;
          started = false;
        },
        onBeforeTools: (tools, spokeText) => {
          const filler = fillerFor(tools, spokeText);
          if (!filler) return;
          if (firstAt === null) firstWasFiller = true;
          // Not interruptible: it is short, and it keeps interrupts about the model's words.
          sendText(filler, true, { interruptible: false });
        },
      });

      if (firstAt !== null) {
        const ms = Math.round(firstAt - receivedAt);
        firstTextMs.push(ms);
        log.info({ firstTextMs: ms, firstWasFiller }, "relay: first text");
      }
      if (result.failed) log.warn({ reason: result.failed }, "relay: turn failed");
      if (result.ended && !closed) {
        endAfter(replyText, replyStartedAt, result.failed ? "fallback line" : "closing reply");
      } else if (!result.interrupted && current === turn) {
        armSilence(turnText);
      }
    } finally {
      clearHold();
      if (current === turn) current = null;
    }
  }

  socket.on("message", (raw) => {
    const msg = parse(raw);
    if (!msg) {
      log.warn("relay: unparseable message");
      return;
    }
    switch (msg.type) {
      case "setup": {
        if (callSid) {
          log.warn("relay: repeated setup ignored");
          break;
        }
        const setup = msg as Extract<Inbound, { type: "setup" }>;
        const sid = setup.callSid;
        callSid = sid;
        log = baseLog.child({ callSid });
        log.info("relay: setup");
        deps.live?.add(sid);
        const callerNumber = setup.from && setup.from.length > 0 ? setup.from : null;
        enqueue(async () => {
          const id = await deps.store.startCall({ callSid: sid, callerNumber });
          callId = id;
          const opened = deps.openSession({ callId: id, callSid: sid, callerNumber, log });
          await opened.start();
          session = opened;
          // The greeting plays first; the silence clock starts after it.
          armSilence(greeting());
        }, "call start");
        break;
      }
      case "prompt": {
        const prompt = msg as Extract<Inbound, { type: "prompt" }>;
        if (prompt.last === false) break;
        const receivedAt = performance.now();
        clearSilence();
        log.info({ promptChars: prompt.voicePrompt.length }, "relay: prompt");
        // The caller spoke again before we answered: drop the unfinished answer.
        // Nothing sent yet: the next turn simply answers both parts (the engine takes
        // consecutive caller messages). Text already sent still plays, so the next
        // turn is flagged `continued` and must not repeat it.
        if (current && !current.abort.signal.aborted && current.sent) continuedNext = true;
        current?.abort.abort();
        enqueue(() => runTurn(prompt.voicePrompt, receivedAt), "turn");
        break;
      }
      case "interrupt": {
        const interrupt = msg as Extract<Inbound, { type: "interrupt" }>;
        log.info(
          { durationUntilInterruptMs: interrupt.durationUntilInterruptMs ?? null },
          "relay: interrupt",
        );
        current?.abort.abort();
        // The caller is talking; if no prompt follows, the clock starts again from now.
        armSilence("");
        const heard = interrupt.utteranceUntilInterrupt ?? "";
        enqueue(() => session?.interrupted(heard), "interrupt");
        break;
      }
      case "error":
        log.error("relay: Twilio reported an error");
        break;
      default:
        log.debug({ type: msg.type }, "relay: message ignored");
    }
  });

  socket.on("close", () => {
    closed = true;
    if (endTimer) clearTimeout(endTimer);
    clearSilence();
    current?.abort.abort();
    log.info("relay: closed");
    enqueue(async () => {
      try {
        await session?.finish();
        if (firstTextMs.length > 0) {
          log.info(
            {
              turns: firstTextMs.length,
              p50FirstTextMs: percentile(firstTextMs, 50),
              p90FirstTextMs: percentile(firstTextMs, 90),
            },
            "relay: call latency",
          );
        }
        if (callSid) await deps.store.recordCallEnd(callSid);
        // After finish(), so the summary sees the resolved outcome.
        if (callSid && deps.summaries) {
          if (session && callId) {
            await deps.summaries.fromConversation({
              callId,
              callSid,
              conversation: session.messages,
              log,
            });
          } else {
            // The session never opened: nothing in memory, so summarize from the records.
            await deps.summaries.backstop(callSid, log);
          }
        }
      } finally {
        if (callSid) deps.live?.delete(callSid);
        // The in-memory conversation is dropped once the summary has used it (SPEC "Consent").
        session = null;
      }
    }, "call end");
  });
}
