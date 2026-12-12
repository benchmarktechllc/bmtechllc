import { Writable } from "node:stream";
import twilio from "twilio";
import { buildApp, type CallStore, type SummaryJobs } from "../src/app";
import type { PhoneSession, SessionFactory } from "../src/relay";

export const AUTH_TOKEN = "test-auth-token-not-real";
export const HOST = "voice.test";

export function sign(url: string, params: Record<string, string> = {}): string {
  return twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, params);
}

export function memoryStore() {
  const started: { callSid: string; callerNumber: string | null }[] = [];
  const ended: string[] = [];
  const store: CallStore = {
    startCall: async (input) => {
      started.push(input);
      return `call-${started.length}`;
    },
    recordCallEnd: async (callSid) => {
      ended.push(callSid);
    },
  };
  return { store, started, ended };
}

/** A session that answers every caller turn with a fixed reply, as two tokens. */
export const echoSessions: SessionFactory = () => {
  const session: PhoneSession = {
    ended: false,
    messages: [],
    start: async () => {},
    handleCallerTurn: async (text, hooks) => {
      hooks.onText?.("I heard: ");
      hooks.onText?.(text);
      hooks.onResponseEnd?.();
      return {
        replies: [`I heard: ${text}`],
        toolCalls: [],
        requests: [],
        ended: false,
        refused: false,
        interrupted: false,
        failed: null,
      };
    },
    interrupted: () => {},
    fail: () => null,
    finish: async () => {},
  };
  return session;
};

/** Collects the server's JSON log lines. */
export function logCapture() {
  const lines: Record<string, unknown>[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _enc, done) {
      for (const line of String(chunk).split("\n")) if (line) lines.push(JSON.parse(line));
      done();
    },
  });
  return { lines, logger: { level: "info", stream } };
}

export async function testApp(
  store = memoryStore().store,
  opts: {
    openSession?: SessionFactory;
    speechMs?: (text: string) => number;
    silenceMs?: number;
    holdMs?: number;
    rescueMs?: number;
    summaries?: SummaryJobs;
    logger?: ReturnType<typeof logCapture>["logger"];
  } = {},
) {
  return buildApp({
    authToken: AUTH_TOKEN,
    publicBaseUrl: undefined,
    store,
    openSession: opts.openSession ?? echoSessions,
    speechMs: opts.speechMs,
    // Long by default so ordinary tests never hit it.
    silenceMs: opts.silenceMs ?? 60_000,
    holdMs: opts.holdMs,
    rescueMs: opts.rescueMs,
    summaries: opts.summaries,
    logger: opts.logger,
  });
}

export function form(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

export function unescapeXml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
