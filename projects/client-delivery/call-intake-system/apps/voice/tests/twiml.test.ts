import { describe, expect, it } from "vitest";
import { AUTH_TOKEN, HOST, form, sign, testApp, unescapeXml } from "./helpers";

// The exact wording agreed in SPEC.md, with {firmName} filled. Written out in full on purpose,
// so any change to the template or the firm name fails this test.
const EXPECTED_GREETING =
  "Thanks for calling Gavelhead. I'm the firm's AI assistant, and this call is transcribed so our team can follow up. How can I help?";

const params = { CallSid: "CA00000000000000000000000000000001", From: "+15550100001" };

async function postTwiml(signature?: string) {
  const app = await testApp();
  const headers: Record<string, string> = {
    host: HOST,
    "content-type": "application/x-www-form-urlencoded",
  };
  if (signature) headers["x-twilio-signature"] = signature;
  return app.inject({ method: "POST", url: "/twiml", headers, payload: form(params) });
}

describe("POST /twiml", () => {
  it("returns the configured greeting word for word as welcomeGreeting", async () => {
    const res = await postTwiml(sign(`https://${HOST}/twiml`, params));
    expect(res.statusCode).toBe(200);
    const match = res.body.match(/welcomeGreeting="([^"]*)"/);
    expect(match).not.toBeNull();
    expect(unescapeXml(match![1]!)).toBe(EXPECTED_GREETING);
  });

  it("points ConversationRelay at the wss relay and the greeting cannot be interrupted", async () => {
    const res = await postTwiml(sign(`https://${HOST}/twiml`, params));
    expect(res.body).toContain(`url="wss://${HOST}/relay"`);
    expect(res.body).toContain(`action="https://${HOST}/connect-action"`);
    expect(res.body).toContain(`welcomeGreetingInterruptible="none"`);
  });

  it("rejects a request without a signature", async () => {
    expect((await postTwiml()).statusCode).toBe(403);
  });

  it("rejects a request with a wrong signature", async () => {
    const wrong = sign(`https://${HOST}/twiml`, { ...params, From: "+15550100999" });
    expect((await postTwiml(wrong)).statusCode).toBe(403);
  });

  it("rejects a signature made with another auth token", async () => {
    const { default: twilio } = await import("twilio");
    const other = twilio.getExpectedTwilioSignature(
      AUTH_TOKEN + "x",
      `https://${HOST}/twiml`,
      params,
    );
    expect((await postTwiml(other)).statusCode).toBe(403);
  });
});

describe("other webhooks", () => {
  it.each(["/call-status", "/connect-action"])("%s rejects unsigned requests", async (url) => {
    const app = await testApp();
    const res = await app.inject({
      method: "POST",
      url,
      headers: { host: HOST, "content-type": "application/x-www-form-urlencoded" },
      payload: form(params),
    });
    expect(res.statusCode).toBe(403);
  });

  it("/call-status records the end of a completed call", async () => {
    const { memoryStore } = await import("./helpers");
    const mem = memoryStore();
    const app = await testApp(mem.store);
    const body = { ...params, CallStatus: "completed" };
    const res = await app.inject({
      method: "POST",
      url: "/call-status",
      headers: {
        host: HOST,
        "content-type": "application/x-www-form-urlencoded",
        "x-twilio-signature": sign(`https://${HOST}/call-status`, body),
      },
      payload: form(body),
    });
    expect(res.statusCode).toBe(204);
    expect(mem.ended).toEqual([params.CallSid]);
  });

  it("/health returns 200", async () => {
    const app = await testApp();
    expect((await app.inject({ method: "GET", url: "/health" })).statusCode).toBe(200);
  });
});
