import type { FastifyBaseLogger } from "fastify";
import type { WebSocket } from "ws";
import type { CallStore } from "./app";

type Inbound =
  | { type: "setup"; callSid: string; from?: string }
  | { type: "prompt"; voicePrompt: string; last?: boolean }
  | { type: "interrupt" }
  | { type: "dtmf" }
  | { type: "error"; description?: string }
  | { type: string };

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

/** Slice 1: record the call and echo each final prompt. Transcript text is never logged. */
export function handleRelay(socket: WebSocket, store: CallStore, baseLog: FastifyBaseLogger) {
  let callSid: string | null = null;
  let log = baseLog;

  const send = (msg: Record<string, unknown>) => socket.send(JSON.stringify(msg));

  socket.on("message", (raw) => {
    const msg = parse(raw);
    if (!msg) {
      log.warn("relay: unparseable message");
      return;
    }
    switch (msg.type) {
      case "setup": {
        const setup = msg as Extract<Inbound, { type: "setup" }>;
        callSid = setup.callSid;
        log = baseLog.child({ callSid });
        log.info("relay: setup");
        const callerNumber = setup.from && setup.from.length > 0 ? setup.from : null;
        store.recordCallStart({ callSid, callerNumber }).catch((err: unknown) => {
          log.error({ err }, "relay: failed to record call start");
        });
        break;
      }
      case "prompt": {
        const prompt = msg as Extract<Inbound, { type: "prompt" }>;
        if (prompt.last === false) break;
        log.info({ promptChars: prompt.voicePrompt.length }, "relay: prompt");
        send({ type: "text", token: `I heard: ${prompt.voicePrompt}`, last: true });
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
    log.info("relay: closed");
    if (callSid) {
      store.recordCallEnd(callSid).catch((err: unknown) => {
        log.error({ err }, "relay: failed to record call end");
      });
    }
  });
}
