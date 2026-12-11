import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type { SummaryJobs } from "../src/app";
import { form, HOST, memoryStore, sign, testApp } from "./helpers";

// Slice 8 wiring: the relay summarizes at socket close from the in-memory
// conversation; the status callback is only a backstop for calls no relay has.

type App = Awaited<ReturnType<typeof testApp>>;
let app: App | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

function fakeJobs() {
  const conversation: string[] = [];
  const backstop: string[] = [];
  const jobs: SummaryJobs = {
    fromConversation: async ({ callSid }) => {
      conversation.push(callSid);
    },
    backstop: async (callSid) => {
      backstop.push(callSid);
    },
  };
  return { jobs, conversation, backstop };
}

async function statusCallback(target: App, callSid: string, host = HOST) {
  const body = { CallSid: callSid, CallStatus: "completed", AccountSid: "AC-test" };
  const res = await target.inject({
    method: "POST",
    url: "/call-status",
    headers: {
      host,
      "content-type": "application/x-www-form-urlencoded",
      "x-twilio-signature": sign(`https://${host}/call-status`, body),
    },
    payload: form(body),
  });
  expect(res.statusCode).toBe(204);
}

describe("post-call summary wiring", () => {
  it("a status callback while the relay is open leaves the summary to socket close", async () => {
    const fake = fakeJobs();
    const mem = memoryStore();
    app = await testApp(mem.store, { summaries: fake.jobs });
    await app.listen({ port: 0, host: "127.0.0.1" });
    const host = `127.0.0.1:${(app.server.address() as AddressInfo).port}`;
    const ws = new WebSocket(`ws://${host}/relay`, {
      headers: { "x-twilio-signature": sign(`wss://${host}/relay`) },
    });
    await new Promise<void>((resolve) => ws.on("open", () => resolve()));
    ws.send(JSON.stringify({ type: "setup", callSid: "CA-sum-1", from: "+15550100003" }));
    await expect.poll(() => mem.started.length).toBe(1);

    await statusCallback(app, "CA-sum-1", host);
    ws.close();
    await expect.poll(() => fake.conversation).toEqual(["CA-sum-1"]);
    expect(fake.backstop).toEqual([]);

    // A late status callback after the relay finished goes to the backstop, which
    // finds the summary already claimed (core summary tests cover the claim).
    await statusCallback(app, "CA-sum-1", host);
    await expect.poll(() => fake.backstop).toEqual(["CA-sum-1"]);
  });

  it("a status callback for a call no relay has runs the backstop", async () => {
    const fake = fakeJobs();
    app = await testApp(memoryStore().store, { summaries: fake.jobs });
    await statusCallback(app, "CA-sum-2");
    await expect.poll(() => fake.backstop).toEqual(["CA-sum-2"]);
    expect(fake.conversation).toEqual([]);
  });
});
