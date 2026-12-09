import type { FastifyBaseLogger } from "fastify";
import {
  errorFields,
  estimateSpeechMs,
  fillerFor,
  type EngineLog,
  type TurnHooks,
  type TurnResult,
} from "@intake/core/engine";
import type { WebSocket } from "ws";
import type { CallStore } from "./app";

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
  start(): Promise<void>;
  handleCallerTurn(text: string, hooks: TurnHooks): Promise<TurnResult>;
  interrupted(heard: string): void;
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
}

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
 */
export function handleRelay(socket: WebSocket, deps: RelayDeps, baseLog: FastifyBaseLogger) {
  const speechMs = deps.speechMs ?? estimateSpeechMs;
  let callSid: string | null = null;
  let log = baseLog;
  let session: PhoneSession | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  let current: AbortController | null = null;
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

  async function runTurn(text: string, receivedAt: number) {
    if (!session || session.ended || closed) return;
    const abort = new AbortController();
    current = abort;
    let firstAt: number | null = null;
    let firstWasFiller = false;
    let held: string | null = null;
    let replyStartedAt = 0;
    let replyText = "";

    const sendText = (token: string, last: boolean, extra: Record<string, unknown> = {}) => {
      if (abort.signal.aborted) return;
      if (firstAt === null) firstAt = performance.now();
      send({ type: "text", token, last, ...extra });
    };

    try {
      const result = await session.handleCallerTurn(text, {
        signal: abort.signal,
        onText: (delta) => {
          if (held === null) {
            replyStartedAt = performance.now();
            replyText = "";
          } else {
            sendText(held, false);
          }
          held = delta;
          replyText += delta;
        },
        onResponseEnd: () => {
          if (held !== null) sendText(held, true);
          held = null;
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
      if (result.ended && !closed) {
        const wait = Math.max(0, replyStartedAt + speechMs(replyText) - performance.now());
        log.info({ endInMs: Math.round(wait) }, "relay: ending call after closing reply");
        endTimer = setTimeout(() => send({ type: "end" }), wait);
      }
    } finally {
      if (current === abort) current = null;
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
        const callerNumber = setup.from && setup.from.length > 0 ? setup.from : null;
        enqueue(async () => {
          const callId = await deps.store.startCall({ callSid: sid, callerNumber });
          const opened = deps.openSession({ callId, callSid: sid, callerNumber, log });
          await opened.start();
          session = opened;
        }, "call start");
        break;
      }
      case "prompt": {
        const prompt = msg as Extract<Inbound, { type: "prompt" }>;
        if (prompt.last === false) break;
        const receivedAt = performance.now();
        log.info({ promptChars: prompt.voicePrompt.length }, "relay: prompt");
        // The caller spoke again before we answered: drop the unfinished answer.
        current?.abort();
        enqueue(() => runTurn(prompt.voicePrompt, receivedAt), "turn");
        break;
      }
      case "interrupt": {
        const interrupt = msg as Extract<Inbound, { type: "interrupt" }>;
        log.info(
          { durationUntilInterruptMs: interrupt.durationUntilInterruptMs ?? null },
          "relay: interrupt",
        );
        current?.abort();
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
    current?.abort();
    log.info("relay: closed");
    enqueue(async () => {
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
    }, "call end");
  });
}
