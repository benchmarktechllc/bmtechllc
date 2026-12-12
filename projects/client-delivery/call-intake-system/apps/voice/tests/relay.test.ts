import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type { Db } from "@intake/core/db";
import { CallSession, defaultHandlers, type ToolHandlers } from "@intake/core/engine";
import { firm } from "@intake/core/firm";
import { greeting } from "@intake/core/greeting";
import { fakeModel, text, toolUse, type Step } from "./fake-model";
import type { SessionFactory } from "../src/relay";
import { logCapture, memoryStore, sign, testApp } from "./helpers";

type App = Awaited<ReturnType<typeof testApp>>;
let app: App | undefined;

afterEach(async () => {
  await app?.close();
  app = undefined;
});

async function start(store = memoryStore(), opts: Parameters<typeof testApp>[1] = {}) {
  app = await testApp(store.store, opts);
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

/** Every message the server sends, in order. */
function collect(ws: WebSocket): Record<string, unknown>[] {
  const inbox: Record<string, unknown>[] = [];
  ws.on("message", (data) => inbox.push(JSON.parse(String(data))));
  return inbox;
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

  it("records the call on setup, streams the reply with last on the final token, records the end", async () => {
    const mem = memoryStore();
    const { host } = await start(mem);
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);
    const inbox = collect(ws);

    ws.send(JSON.stringify({ type: "setup", callSid: "CA123", from: "+15550100002" }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "partial", last: false }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "I need a lawyer", last: true }));
    await expect.poll(() => inbox.length).toBe(2);
    expect(inbox).toEqual([
      { type: "text", token: "I heard: ", last: false },
      { type: "text", token: "I need a lawyer", last: true },
    ]);
    expect(mem.started).toEqual([{ callSid: "CA123", callerNumber: "+15550100002" }]);

    ws.close();
    await expect.poll(() => mem.ended).toEqual(["CA123"]);
  });

  /** A session whose reply is the given tokens, `gapMs` apart. */
  const slowReply =
    (tokens: string[], gapMs: number): SessionFactory =>
    () => ({
      ended: false,
      messages: [],
      start: async () => {},
      handleCallerTurn: async (_text, hooks) => {
        for (const [i, t] of tokens.entries()) {
          if (i > 0) await new Promise((r) => setTimeout(r, gapMs));
          hooks.onText?.(t);
        }
        hooks.onResponseEnd?.();
        return {
          replies: [tokens.join("")],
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
    });

  it("first sentence is sent without waiting for the second", async () => {
    const { host } = await start(memoryStore(), {
      openSession: slowReply(["One. ", "Two."], 600),
      holdMs: 30,
    });
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);
    const inbox = collect(ws);
    ws.send(JSON.stringify({ type: "setup", callSid: "CA124" }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "hi", last: true }));
    // Well before the second token (600 ms): the first is already out, not last.
    await expect.poll(() => inbox.length, { timeout: 400 }).toBe(1);
    expect(inbox[0]).toEqual({ type: "text", token: "One. ", last: false });
    // The second is held, then sent at once when the reply ends, as the last token.
    await expect.poll(() => inbox.length).toBe(2);
    expect(inbox[1]).toEqual({ type: "text", token: "Two.", last: true });
    ws.close();
  });

  it("closes the reply with a single space and last: true when nothing is held", async () => {
    const { host } = await start(memoryStore(), {
      openSession: slowReply(["Only one."], 0),
      holdMs: 10,
    });
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);
    const inbox = collect(ws);
    ws.send(JSON.stringify({ type: "setup", callSid: "CA125" }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "hi", last: true }));
    await expect.poll(() => inbox.length).toBe(1);
    // Sent by the hold timer only if the reply outlives it; here it ends first.
    expect(inbox[0]).toEqual({ type: "text", token: "Only one.", last: true });
    ws.close();
  });

  it("sends a held token on the timer, then closes with a blank last token", async () => {
    const { host } = await start(memoryStore(), {
      openSession: () => {
        const s = slowReply(["Held."], 0)({} as never);
        s.handleCallerTurn = async (_t, hooks) => {
          hooks.onText?.("Held.");
          await new Promise((r) => setTimeout(r, 200));
          hooks.onResponseEnd?.();
          return {
            replies: ["Held."],
            toolCalls: [],
            requests: [],
            ended: false,
            refused: false,
            interrupted: false,
            failed: null,
          };
        };
        return s;
      },
      holdMs: 30,
    });
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);
    const inbox = collect(ws);
    ws.send(JSON.stringify({ type: "setup", callSid: "CA126" }));
    ws.send(JSON.stringify({ type: "prompt", voicePrompt: "hi", last: true }));
    await expect.poll(() => inbox.length).toBe(2);
    expect(inbox).toEqual([
      { type: "text", token: "Held.", last: false },
      { type: "text", token: " ", last: true },
    ]);
    ws.close();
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

// The real engine behind the relay, with a scripted model and an in-memory transcript.
describe("relay with the engine", () => {
  const NOW = new Date("2026-12-10T15:00:00Z");
  const handlers: ToolHandlers = {
    ...defaultHandlers,
    save_intake: async () => ({ content: JSON.stringify({ saved: true, still_missing: [] }) }),
    get_available_slots: async () => ({ content: JSON.stringify({ times: [] }) }),
    record_consent_objection: async () => ({
      content: JSON.stringify({ transcript_saving: "stopped" }),
      transcriptOff: true,
    }),
  };

  async function call(script: Step[], opts: { silenceMs?: number; rescueMs?: number } = {}) {
    const model = fakeModel(script);
    const turns: [string, string][] = [];
    const sessions: CallSession[] = [];
    const resolved: { endedByAssistant: boolean }[] = [];
    const failures: string[] = [];
    const logs = logCapture();
    const mem = memoryStore();
    app = await testApp(mem.store, {
      logger: logs.logger,
      speechMs: () => 0,
      silenceMs: opts.silenceMs,
      rescueMs: opts.rescueMs,
      openSession: ({ callId, callSid, callerNumber, log }) => {
        const session = new CallSession({
          db: {} as Db,
          callId,
          callSid,
          callerNumber,
          client: model.client,
          log,
          handlers,
          now: () => NOW,
          writeTurn: async (who, t) => {
            turns.push([who, t]);
          },
          resolveOutcome: async (input) => {
            resolved.push(input);
          },
          recordFailure: async (reason) => {
            failures.push(reason);
          },
        });
        sessions.push(session);
        return session;
      },
    });
    await app.listen({ port: 0, host: "127.0.0.1" });
    const { port } = app.server.address() as AddressInfo;
    const host = `127.0.0.1:${port}`;
    const ws = connect(host, { "x-twilio-signature": sign(`wss://${host}/relay`) });
    await opened(ws);
    const inbox = collect(ws);
    const say = (msg: Record<string, unknown>) => ws.send(JSON.stringify(msg));
    say({ type: "setup", callSid: "CA200", from: "+15550100003" });
    const finals = () => inbox.filter((m) => m.type === "text" && m.last === true);
    return {
      ws,
      inbox,
      finals,
      say,
      turns,
      sessions,
      requests: model.requests,
      logs,
      mem,
      resolved,
      failures,
    };
  }

  const userBlocks = (m: object) =>
    (m as { content: unknown }).content as { type: string; text: string }[];

  it("stores what was heard when the caller talks over a finished reply, and notes it next turn", async () => {
    const reply = "I'm sorry to hear that. Could you tell me your full name, please?";
    const heard = "I'm sorry to hear that. Could you";
    const c = await call([
      { content: [text(reply)], stop: "end_turn" },
      { content: [text("Thank you, Robin.")], stop: "end_turn" },
    ]);

    c.say({ type: "prompt", voicePrompt: "I was in a car accident.", last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    // Streamed word by word; the full reply was sent.
    expect(
      c.inbox
        .filter((m) => m.type === "text")
        .map((m) => m.token)
        .join(""),
    ).toBe(reply);

    c.say({ type: "interrupt", utteranceUntilInterrupt: heard, durationUntilInterruptMs: 1800 });
    c.say({ type: "prompt", voicePrompt: "Robin Fake.", last: true });
    await expect.poll(() => c.finals().length).toBe(2);
    c.ws.close();
    await expect.poll(() => c.mem.ended).toEqual(["CA200"]);

    // Stored turn equals utteranceUntilInterrupt.
    expect(c.turns).toEqual([
      ["assistant", greeting()],
      ["caller", "I was in a car accident."],
      ["assistant", heard],
      ["caller", "Robin Fake."],
      ["assistant", "Thank you, Robin."],
    ]);

    // History append-only: the full reply stays as sent, the note comes in the next user turn.
    const [first, second] = c.requests;
    expect(second!.messages.slice(0, first!.messages.length)).toEqual(first!.messages);
    expect(second!.messages[first!.messages.length]).toEqual({
      role: "assistant",
      content: [expect.objectContaining({ type: "text", text: reply })],
    });
    const next = userBlocks(second!.messages.at(-1)!);
    expect(next[0]!.text).toContain(`The caller heard only: "${heard}"`);
    expect(next.at(-1)!.text).toBe("Robin Fake.");

    // Latency per turn and per call; no transcript text in the log.
    const latency = c.logs.lines.find((l) => l.msg === "relay: call latency");
    expect(latency).toMatchObject({ callSid: "CA200", turns: 2 });
    expect(typeof latency!.p50FirstTextMs).toBe("number");
    expect(typeof latency!.p90FirstTextMs).toBe("number");
    const logged = JSON.stringify(c.logs.lines);
    expect(logged).not.toContain("car accident");
    expect(logged).not.toContain("Robin");
  });

  it("aborts the stream on an interrupt mid-reply and keeps the cut-off reply out of the history", async () => {
    const c = await call([
      {
        content: [text("Oh no. I'm sorry to hear that. Could you tell me your full name, please?")],
        stop: "end_turn",
        hangAfterTokens: 7,
      },
      { content: [text("Of course, go ahead.")], stop: "end_turn" },
    ]);

    c.say({ type: "prompt", voicePrompt: "I was in a car accident.", last: true });
    // Two sentences were released (text goes out per sentence); one is held back for `last`.
    await expect.poll(() => c.inbox.length).toBe(1);
    c.say({ type: "interrupt", utteranceUntilInterrupt: "Oh no." });
    c.say({ type: "prompt", voicePrompt: "Sorry, one more thing.", last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    expect(c.finals()[0]!.token).toBe("Of course, go ahead.");
    c.ws.close();
    await expect.poll(() => c.mem.ended).toEqual(["CA200"]);

    expect(c.turns.filter(([who]) => who === "assistant").map(([, t]) => t)).toEqual([
      greeting(),
      "Oh no.",
      "Of course, go ahead.",
    ]);
    const [first, second] = c.requests;
    // What was already spoken before the cut-off is kept (as an assistant turn), then the new user turn.
    expect(second!.messages).toHaveLength(first!.messages.length + 2);
    expect(second!.messages.slice(0, first!.messages.length)).toEqual(first!.messages);
    expect(second!.messages.at(-2)!.role).toBe("assistant");
    const next = userBlocks(second!.messages.at(-1)!);
    expect(next[0]!.text).toContain('The caller heard only: "Oh no."');
  });

  it("second prompt before any text: one merged turn, one reply", async () => {
    const c = await call([
      { content: [text("Wrong answer to the first half.")], stop: "end_turn", hangAfterTokens: 0 },
      { content: [text("Of course. I can help with both.")], stop: "end_turn" },
    ]);

    c.say({ type: "prompt", voicePrompt: "I was in a car accident", last: true });
    await expect.poll(() => c.requests.length).toBe(1);
    c.say({ type: "prompt", voicePrompt: "and I need to talk to someone", last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    // One reply only: nothing from the aborted first response was sent.
    expect(
      c.inbox
        .filter((m) => m.type === "text")
        .map((m) => m.token)
        .join(""),
    ).toBe("Of course. I can help with both.");
    const second = c.requests[1]!;
    // Both caller messages reach the model, with no continued note; one assistant reply follows.
    const users = second.messages.filter((m) => m.role === "user");
    expect(users.slice(-2).map((m) => userBlocks(m).at(-1)!.text)).toEqual([
      "I was in a car accident",
      "and I need to talk to someone",
    ]);
    expect(JSON.stringify(second.messages)).not.toContain("caller_continued");
    c.ws.close();
  });

  it("second prompt after text: turn flagged continued", async () => {
    const c = await call([
      {
        content: [text("Oh no. I'm sorry to hear that. Could you tell me your full name, please?")],
        stop: "end_turn",
        hangAfterTokens: 7,
      },
      { content: [text("Thanks, I'll pass that on.")], stop: "end_turn" },
    ]);

    c.say({ type: "prompt", voicePrompt: "I was in a car accident", last: true });
    await expect.poll(() => c.inbox.length).toBe(1);
    c.say({ type: "prompt", voicePrompt: "and I need to talk to someone", last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    const [, second] = c.requests;
    const last = userBlocks(second!.messages.at(-1)!);
    expect(last[0]!.text).toContain("<caller_continued>");
    expect(last[0]!.text).toContain("Oh no.");
    expect(last.at(-1)!.text).toBe("and I need to talk to someone");
    // What was spoken is in the history, right before the new user turn.
    const before = second!.messages.at(-2)!;
    expect(before.role).toBe("assistant");
    c.ws.close();
  });

  // r6 call 4: "Okay." started a slow tool, the rest of the line arrived as a second prompt,
  // and a Twilio interrupt with nothing heard landed right after the new turn began.
  it("a late interrupt with nothing heard does not kill the reply to a newer prompt", async () => {
    const c = await call([
      { content: [toolUse("get_available_slots", {})], stop: "tool_use" },
      { content: [text("Which day suits you?")], stop: "end_turn", hangAfterTokens: 0 },
      {
        content: [text("Monday morning it is. I've set up that callback.")],
        stop: "end_turn",
        delayMs: 300,
      },
    ]);

    c.say({ type: "prompt", voicePrompt: "Okay.", last: true });
    await expect.poll(() => c.requests.length).toBe(2);
    c.say({
      type: "prompt",
      voicePrompt: "I'd like an attorney to call me back the next weekday morning.",
      last: true,
    });
    await expect.poll(() => c.requests.length).toBe(3);
    c.say({ type: "interrupt", utteranceUntilInterrupt: "", durationUntilInterruptMs: 0 });
    await expect
      .poll(() =>
        c
          .inbox!.filter((m) => m.type === "text")
          .map((m) => m.token)
          .join(""),
      )
      .toContain("Monday morning it is.");
    await expect.poll(() => c.finals().length).toBe(2);
    expect(c.requests).toHaveLength(3);
    c.ws.close();
  });

  it("answers again when a stale interrupt cuts a fresh reply and no prompt follows", async () => {
    const c = await call(
      [
        {
          content: [
            text("Oh no. I'm sorry to hear that. Could you tell me your full name, please?"),
          ],
          stop: "end_turn",
          hangAfterTokens: 7,
        },
        {
          content: [text("Sorry about that. Could you tell me your full name?")],
          stop: "end_turn",
        },
      ],
      { rescueMs: 50 },
    );

    c.say({ type: "prompt", voicePrompt: "I was in a car accident.", last: true });
    await expect.poll(() => c.inbox.length).toBe(1);
    c.say({ type: "interrupt", utteranceUntilInterrupt: "", durationUntilInterruptMs: 0 });
    await expect.poll(() => c.requests.length).toBe(2);
    await expect.poll(() => c.finals().length).toBe(1);
    expect(
      c.inbox
        .slice(1)
        .filter((m) => m.type === "text")
        .map((m) => m.token)
        .join(""),
    ).toBe("Sorry about that. Could you tell me your full name?");
    // The retry adds no caller line: the last user message carries the lost-reply note only.
    const last = userBlocks(c.requests[1]!.messages.at(-1)!);
    expect(last.map((b) => b.text).join("\n")).toContain("<reply_lost>");
    expect(c.turns.filter(([who]) => who === "caller")).toEqual([
      ["caller", "I was in a car accident."],
    ]);
    c.ws.close();
  });

  it("a prompt that follows the interrupt cancels the retry", async () => {
    const c = await call(
      [
        {
          content: [
            text("Oh no. I'm sorry to hear that. Could you tell me your full name, please?"),
          ],
          stop: "end_turn",
          hangAfterTokens: 7,
        },
        { content: [text("Go ahead.")], stop: "end_turn" },
      ],
      { rescueMs: 150 },
    );

    c.say({ type: "prompt", voicePrompt: "I was in a car accident.", last: true });
    await expect.poll(() => c.inbox.length).toBe(1);
    c.say({ type: "interrupt", utteranceUntilInterrupt: "", durationUntilInterruptMs: 0 });
    c.say({ type: "prompt", voicePrompt: "Sorry, wait.", last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    await new Promise((r) => setTimeout(r, 300));
    expect(c.requests).toHaveLength(2);
    expect(c.finals()).toHaveLength(1);
    c.ws.close();
  });

  it("speaks a filler before a slow tool, tracks the reply after it, and ends after the closing line", async () => {
    const c = await call([
      { content: [toolUse("get_available_slots", {})], stop: "tool_use" },
      { content: [text("Booking isn't open yet, so I can set up a callback.")], stop: "end_turn" },
      { content: [text(firm.closingLine), toolUse("end_call", {})], stop: "tool_use" },
      { content: [toolUse("end_call", {})], stop: "tool_use" },
    ]);

    c.say({ type: "prompt", voicePrompt: "Can I book a time?", last: true });
    await expect.poll(() => c.finals().length).toBe(2);
    expect(c.inbox[0]).toEqual({
      type: "text",
      token: "Let me check the calendar.",
      last: true,
      interruptible: false,
    });

    c.say({ type: "prompt", voicePrompt: "No thanks, that's all.", last: true });
    await expect.poll(() => c.inbox.some((m) => m.type === "end")).toBe(true);
    expect(c.sessions[0]!.afterToolSpeech).toEqual([
      { tools: ["get_available_slots"], spoken: "full" },
    ]);
    c.ws.close();
    await expect.poll(() => c.mem.ended).toEqual(["CA200"]);
    expect(c.turns.at(-1)).toEqual(["assistant", firm.closingLine]);
    // The outcome is resolved once, on socket close, knowing the assistant ended the call.
    expect(c.resolved).toEqual([{ endedByAssistant: true }]);
  });

  it("speaks the fallback line and ends the call when the caller stays silent", async () => {
    const c = await call([], { silenceMs: 50 });
    await expect.poll(() => c.inbox.some((m) => m.type === "end")).toBe(true);
    expect(c.inbox).toEqual([
      { type: "text", token: firm.fallbackLine, last: true },
      { type: "end" },
    ]);
    expect(c.failures).toEqual(["silence"]);
    expect(c.logs.lines.some((l) => l.msg === "relay: caller silent")).toBe(true);
    c.ws.close();
    await expect.poll(() => c.mem.ended).toEqual(["CA200"]);
    expect(c.turns.at(-1)).toEqual(["assistant", firm.fallbackLine]);
  });

  it("restarts the silence clock after each reply, and a prompt stops it", async () => {
    const c = await call([{ content: [text("What's your name?")], stop: "end_turn" }], {
      silenceMs: 150,
    });
    c.say({ type: "prompt", voicePrompt: "Hi.", last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    expect(c.inbox.some((m) => m.token === firm.fallbackLine)).toBe(false);
    await expect.poll(() => c.inbox.some((m) => m.type === "end")).toBe(true);
    expect(c.finals().at(-1)?.token).toBe(firm.fallbackLine);
    expect(c.failures).toEqual(["silence"]);
    c.ws.close();
  });

  it("ends the call after the fallback line when a turn fails", async () => {
    const c = await call([{ content: [text("I can")], stop: "refusal" }]);
    c.say({ type: "prompt", voicePrompt: "Hi.", last: true });
    await expect.poll(() => c.inbox.some((m) => m.type === "end")).toBe(true);
    const spoken = c.inbox
      .filter((m) => m.type === "text")
      .map((m) => m.token)
      .join("");
    expect(spoken).toBe(`I can${firm.fallbackLine}`);
    expect(c.finals().at(-1)?.token).toBe(firm.fallbackLine);
    expect(c.failures).toEqual(["refusal"]);
    expect(c.logs.lines.some((l) => l.msg === "relay: turn failed" && l.reason === "refusal")).toBe(
      true,
    );
    c.ws.close();
  });

  it("writes no turns after a consent objection, and logs no transcript text anywhere in the call", async () => {
    const callerLines = [
      "My landlord kept my whole security deposit.",
      "Wait, I don't want this call transcribed.",
      "Quinn Marlowe, at quinn dot marlowe at example dot com.",
      "No, that's all.",
    ];
    const replies = [
      "I'm sorry about the deposit. May I have your full name?",
      firm.consentObjectionReply,
      "Thank you, Quinn.",
    ];
    const c = await call([
      { content: [text(replies[0]!)], stop: "end_turn" },
      { content: [toolUse("record_consent_objection", {})], stop: "tool_use" },
      { content: [text(replies[1]!)], stop: "end_turn" },
      {
        content: [
          toolUse("save_intake", { name: "Quinn Marlowe", email: "quinn.marlowe@example.com" }),
        ],
        stop: "tool_use",
      },
      { content: [text(replies[2]!)], stop: "end_turn" },
      { content: [text(firm.closingLine), toolUse("end_call", {})], stop: "tool_use" },
      { content: [toolUse("end_call", {})], stop: "tool_use" },
    ]);

    c.say({ type: "prompt", voicePrompt: callerLines[0], last: true });
    await expect.poll(() => c.finals().length).toBe(1);
    c.say({
      type: "interrupt",
      utteranceUntilInterrupt: "I'm sorry about the",
      durationUntilInterruptMs: 900,
    });
    c.say({ type: "prompt", voicePrompt: callerLines[1], last: true });
    await expect.poll(() => c.finals().length).toBe(2);
    await c.sessions[0]!.flush();
    const before = c.turns.length;
    c.say({ type: "prompt", voicePrompt: callerLines[2], last: true });
    // A text-less save_intake gets the "Okay." filler first, then the reply.
    await expect.poll(() => c.finals().length).toBe(4);
    c.say({ type: "prompt", voicePrompt: callerLines[3], last: true });
    await expect.poll(() => c.inbox.some((m) => m.type === "end")).toBe(true);
    c.ws.close();
    await expect.poll(() => c.mem.ended).toEqual(["CA200"]);

    // Nothing written after the objection; the database deletes the earlier turns
    // (packages/core/tests/consent.test.ts).
    expect(c.turns.length).toBe(before);
    expect(c.turns.map(([, t]) => t)).not.toContain(firm.consentObjectionReply);

    // Every log line of the call, from the relay and the engine.
    expect(c.logs.lines.length).toBeGreaterThan(10);
    expect(c.logs.lines.some((l) => l.callSid === "CA200")).toBe(true);
    const logged = JSON.stringify(c.logs.lines);
    for (const said of [...callerLines, ...replies, firm.closingLine, greeting()]) {
      expect(logged).not.toContain(said);
    }
    for (const word of [
      "landlord",
      "deposit",
      "transcribed",
      "Quinn",
      "Marlowe",
      "quinn.marlowe",
    ]) {
      expect(logged).not.toContain(word);
    }
  });
});
