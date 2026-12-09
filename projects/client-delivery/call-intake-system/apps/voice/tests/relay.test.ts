import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { memoryStore, sign, testApp } from "./helpers";

type App = Awaited<ReturnType<typeof testApp>>;
let app: App | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function start(store = memoryStore()) {
  app = await testApp(store.store);
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  return { host: `127.0.0.1:${port}`, store };
}

function connect(host: string, headers: Record<string, string> = {}) {
  return new WebSocket(`ws://${host}/relay`, { headers });
}

function rejectedStatus(ws: WebSocket): Promise<number> {
  return new Promise((resolve, reject) => {
    ws.on("unexpected-response", (_req, res) => resolve(res.statusCode ?? 0));
    ws.on("open", () => reject(new Error("upgrade was accepted")));
  });
}

function opened(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    ws.on("open", () => resolve());
    ws.on("unexpected-response", (_req, res) => reject(new Error(`rejected: ${res.statusCode}`)));
  });
}

function nextMessage(ws: WebSocket): Promise<Record<string, unknown>> {
  return new Promise((resolve) => ws.once("message", (data) => resolve(JSON.parse(String(data)))));
}

describe("GET /relay (WebSocket)", () => {
  it("rejects an upgrade without a signature", async () => {
    const { host } = await start();
    expect(await rejectedStatus(connect(host))).toBe(403);
  });

  it("rejects an upgrade with a signature for another URL", async () => {
    const { host } = await start();
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/other`) });
    expect(await rejectedStatus(ws)).toBe(403);
  });

  it.each(["wss", "https"])("accepts a signature over the %s form of the URL", async (scheme) => {
    const { host } = await start();
    const ws = connect(host, { "x-twilio-signature": sign(`${scheme}://${host}/relay`) });
    await opened(ws);
    ws.close();
  });

  it("records the call on setup, echoes a final prompt, and records the end", async () => {
    const mem = memoryStore();
    const { host } = await start(mem);
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);

    ws.send(JSON.stringify({ type: "setup", callSid: "CA123", from: "+15550100002" }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "partial", last: false }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "I need a lawyer", last: true }));
    const reply = await nextMessage(ws);
    expect(reply).toEqual({ type: "text", token: "I heard: I need a lawyer", last: true });
    expect(mem.started).toEqual([{ callSid: "CA123", callerNumber: "+15550100002" }]);

    ws.close();
    await expect.poll(() => mem.ended).toEqual(["CA123"]);
  });

  it("stores a blocked caller ID as null", async () => {
    const mem = memoryStore();
    const { host } = await start(mem);
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);
    ws.send(JSON.stringify({ type: "setup", callSid: "CA124", from: "" }));
    await expect.poll(() => mem.started).toEqual([{ callSid: "CA124", callerNumber: null }]);
    ws.close();
  });
});
