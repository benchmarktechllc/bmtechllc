import twilio from "twilio";
import { buildApp, type CallStore } from "../src/app";

export const AUTH_TOKEN = "test-auth-token-not-real";
export const HOST = "voice.test";

export function sign(url: string, params: Record<string, string> = {}): string {
  return twilio.getExpectedTwilioSignature(AUTH_TOKEN, url, params);
}

export function memoryStore() {
  const started: { callSid: string; callerNumber: string | null }[] = [];
  const ended: string[] = [];
  const store: CallStore = {
    recordCallStart: async (input) => {
      started.push(input);
    },
    recordCallEnd: async (callSid) => {
      ended.push(callSid);
    },
  };
  return { store, started, ended };
}

export async function testApp(store = memoryStore().store) {
  return buildApp({ authToken: AUTH_TOKEN, publicBaseUrl: undefined, store });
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
