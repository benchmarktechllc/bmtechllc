import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq, inArray } from "drizzle-orm";
import { createDb, getCallBySid, recordCallStart, schema } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import {
  CallSession,
  fillerFor,
  type EngineLog,
  type ModelClient,
  type StreamParams,
} from "../src/engine";
import { firm } from "../src/firm.config";
import { greeting } from "../src/greeting";

// The engine loop with a scripted fake model, against the Compose Postgres. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

type Block = Anthropic.Beta.BetaContentBlock;
const text = (t: string): Block => ({ type: "text", text: t, citations: null }) as Block;
const toolUse = (name: string, input: unknown): Block =>
  ({
    type: "tool_use",
    id: `toolu_${randomUUID()}`,
    name,
    input,
    caller: { type: "direct" },
  }) as Block;

function message(
  content: Block[],
  stop: Anthropic.Beta.BetaStopReason,
): Anthropic.Beta.BetaMessage {
  return {
    id: `msg_${randomUUID()}`,
    type: "message",
    role: "assistant",
    model: "fake",
    content,
    stop_reason: stop,
    stop_sequence: null,
    stop_details: null,
    usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 },
  } as unknown as Anthropic.Beta.BetaMessage;
}

/** Replays scripted responses and records a deep copy of every request. */
function fakeClient(responses: Anthropic.Beta.BetaMessage[]) {
  const requests: StreamParams[] = [];
  const client: ModelClient = {
    stream(params) {
      requests.push(structuredClone(params));
      const msg = responses.shift();
      if (!msg) throw new Error("no scripted response left");
      const listeners: ((d: string) => void)[] = [];
      return {
        on: (_e: "text", l: (d: string) => void) => listeners.push(l),
        finalMessage: async () => {
          for (const b of msg.content) if (b.type === "text") listeners.forEach((l) => l(b.text));
          return msg;
        },
      };
    },
  };
  return { client, requests };
}

describe.skipIf(!url)("CallSession (fake model, Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];
  const logLines: string[] = [];
  const log: EngineLog = {
    info: (o, m) => logLines.push(JSON.stringify({ ...o, m })),
    warn: (o, m) => logLines.push(JSON.stringify({ ...o, m })),
    error: (o, m) => logLines.push(JSON.stringify({ ...o, m })),
  };

  async function newCall() {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber: "+15550100190" });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return { callId: call.id, callSid };
  }

  beforeAll(async () => {
    await runMigrations(db());
  });

  afterAll(async () => {
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db().delete(schema.leads).where(inArray(schema.leads.firstCallId, callIds));
    await conn!.close();
  });

  it("runs the tool loop, stores turns in order, and keeps history append-only", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message(
        [
          text("I'm sorry to hear that. I'll note that down."),
          toolUse("save_intake", {
            practice_area: "personal_injury",
            matter_description: "Car accident.",
          }),
        ],
        "tool_use",
      ),
      message([text("Can I get your full name?")], "end_turn"),
      message([toolUse("save_intake", { name: "Robin Fake", phone: "+15550100190" })], "tool_use"),
      message([text("Got it, Robin.")], "end_turn"),
    ]);
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: "+15550100190",
      client,
      log,
      now: () => new Date("2026-12-10T15:00:00Z"),
    });
    await session.start();

    const streamed: string[] = [];
    const t1 = await session.handleCallerTurn("I was in a car accident.", {
      onText: (d) => streamed.push(d),
    });
    expect(t1.replies).toEqual([
      "I'm sorry to hear that. I'll note that down.",
      "Can I get your full name?",
    ]);
    expect(streamed.join("")).toContain("note that down");
    expect(t1.toolCalls.map((t) => t.name)).toEqual(["save_intake"]);

    await session.handleCallerTurn("Robin Fake, and this number is fine.");
    await session.finish();

    // First user turn carries the call context, then the caller's words.
    const first = requests[0]!.messages[0]!;
    expect(first.role).toBe("user");
    const blocks = first.content as Anthropic.Beta.BetaTextBlockParam[];
    expect(blocks[0]!.text).toContain("<call_context>");
    expect(blocks[0]!.text).toContain("open right now");
    expect(blocks[1]!.text).toBe("I was in a car accident.");
    expect(
      requests
        .slice(1)
        .every((r) => !JSON.stringify(r.messages.slice(1)).includes("<call_context>")),
    ).toBe(true);

    // Append-only: every request's history is a prefix of the next one's.
    for (let i = 1; i < requests.length; i++) {
      const prev = requests[i - 1]!.messages;
      expect(requests[i]!.messages.slice(0, prev.length)).toEqual(prev);
    }

    // Model settings and caching on every request.
    for (const r of requests) {
      expect(r.tool_choice).toEqual({ type: "auto" });
      expect(r.cache_control).toEqual({ type: "ephemeral" });
      expect((r.system as Anthropic.Beta.BetaTextBlockParam[])[0]!.cache_control).toEqual({
        type: "ephemeral",
      });
      expect(r.tools).toHaveLength(7);
    }
    expect(requests[0]).toMatchObject({
      model: "claude-sonnet-5-5",
      thinking: { type: "between_tools" },
      output_config: { effort: "low" },
    });

    // Turns: greeting, then caller and assistant text in order.
    const turns = await db()
      .select()
      .from(schema.callTurns)
      .where(eq(schema.callTurns.callId, callId))
      .orderBy(asc(schema.callTurns.seq));
    expect(turns.map((t) => [t.speaker, t.text])).toEqual([
      ["assistant", greeting()],
      ["caller", "I was in a car accident."],
      ["assistant", "I'm sorry to hear that. I'll note that down."],
      ["assistant", "Can I get your full name?"],
      ["caller", "Robin Fake, and this number is fine."],
      ["assistant", "Got it, Robin."],
    ]);

    // Intake landed on the call and the lead.
    const [call] = await db().select().from(schema.calls).where(eq(schema.calls.id, callId));
    expect(call).toMatchObject({ practiceArea: "personal_injury", statedName: "Robin Fake" });
    expect(call?.leadId).not.toBeNull();

    // No transcript text in the log lines.
    const logged = logLines.join("\n");
    expect(logged).not.toContain("car accident");
    expect(logged).not.toContain("Robin");
    expect(logged).toContain(callSid);
  });

  /** Every user message with a tool_result block must carry nothing but tool results. */
  const noToolResultWithCallerText = (messages: StreamParams["messages"]) => {
    for (const m of messages) {
      if (m.role !== "user" || typeof m.content === "string") continue;
      const types = m.content.map((b) => b.type);
      if (types.includes("tool_result")) expect(new Set(types)).toEqual(new Set(["tool_result"]));
    }
  };

  it("a follow-up after a question is never spoken", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message(
        [
          text("I'm sorry about that. May I have your full name?"),
          toolUse("save_intake", { practice_area: "personal_injury" }),
        ],
        "tool_use",
      ),
      message([text("Thanks, Robin.")], "end_turn"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const spoken: string[] = [];
    const t1 = await session.handleCallerTurn("I hurt my shoulder.", {
      onText: (d) => spoken.push(d),
    });
    expect(t1.replies).toEqual(["I'm sorry about that. May I have your full name?"]);
    expect(spoken.join("")).not.toContain("Thanks, Robin.");
    expect(requests).toHaveLength(2);
    noToolResultWithCallerText(session.messages as StreamParams["messages"]);
    await session.finish();
  });

  /** First request streams one sentence, then hangs until aborted; later ones reply normally. */
  function abortableClient(reply: string) {
    const requests: StreamParams[] = [];
    const client: ModelClient = {
      stream(params, options) {
        requests.push(structuredClone(params));
        const first = requests.length === 1;
        const listeners: ((d: string) => void)[] = [];
        return {
          on: (_e: "text", l: (d: string) => void) => listeners.push(l),
          finalMessage: async () => {
            if (first) {
              listeners.forEach((l) => l("The office is closed right now. "));
              await new Promise<void>((resolve) =>
                options?.signal?.addEventListener("abort", () => resolve()),
              );
              throw Object.assign(new Error("aborted"), { name: "AbortError" });
            }
            listeners.forEach((l) => l(reply));
            return message([text(reply)], "end_turn");
          },
        };
      },
    };
    return { client, requests };
  }

  async function abortedFirstTurn(reply: string) {
    const { callId, callSid } = await newCall();
    const { client, requests } = abortableClient(reply);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const ctrl = new AbortController();
    const t1 = session.handleCallerTurn("I need a lawyer", {
      signal: ctrl.signal,
      onText: () => setTimeout(() => ctrl.abort(), 0),
    });
    expect((await t1).interrupted).toBe(true);
    return { session, requests };
  }

  it("aborted turn keeps what was spoken in history", async () => {
    const { session, requests } = await abortedFirstTurn("Anything else?");
    const last = session.messages.at(-1)!;
    expect(last.role).toBe("assistant");
    expect(JSON.stringify(last)).toContain("The office is closed right now.");
    await session.handleCallerTurn("and on Monday?");
    const roles = (requests[1]!.messages as { role: string }[]).map((m) => m.role);
    expect(roles).toEqual(["user", "assistant", "user"]);
    await session.finish();
  });

  it("continued turn carries the note", async () => {
    const { session, requests } = await abortedFirstTurn("Monday works.");
    await session.handleCallerTurn("and on Monday?", { continued: true });
    const blocks = JSON.stringify(requests[1]!.messages.at(-1));
    expect(blocks).toContain("<caller_continued>");
    expect(blocks).toContain("The office is closed right now.");
    // The note is for one turn only.
    await session.handleCallerTurn("thanks");
    expect(JSON.stringify(requests.at(-1)!.messages.at(-1))).not.toContain("caller_continued");
    await session.finish();
  });

  it("a resumed turn re-answers the last caller line without adding a caller turn", async () => {
    const { session, requests } = await abortedFirstTurn("Monday works.");
    const before = session.messages.length;
    await session.handleCallerTurn("", { resume: true });
    const last = JSON.stringify(requests.at(-1)!.messages.at(-1));
    expect(last).toContain("<reply_lost>");
    // One new user message (the note), then the reply; the caller's words are not repeated or rewritten.
    expect(session.messages.length).toBe(before + 2);
    expect(JSON.stringify(session.messages)).not.toContain('"text":""');
    await session.finish();
  });

  it("buffers the follow-up after a question and drops it if it asks again", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message(
        [
          text("I'm sorry about that. May I have your full name?"),
          toolUse("save_intake", { practice_area: "personal_injury" }),
        ],
        "tool_use",
      ),
      message([text("Could you tell me your name?")], "end_turn"),
      message([text("Thanks, Robin.")], "end_turn"),
    ]);
    const turns: string[] = [];
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: null,
      client,
      log,
      writeTurn: async (who, t) => void turns.push(`${who}: ${t}`),
    });
    const spoken: string[] = [];
    const t1 = await session.handleCallerTurn("I hurt my shoulder.", {
      onText: (d) => spoken.push(d),
    });
    expect(t1.replies).toEqual(["I'm sorry about that. May I have your full name?"]);
    expect(spoken.join("")).not.toContain("Could you tell");
    // The model's own message stays in the history as is.
    expect(session.messages.at(-1)?.role).toBe("assistant");
    expect(JSON.stringify(session.messages.at(-1))).toContain("Could you tell me your name?");

    await session.handleCallerTurn("Robin Fake.");
    expect(requests).toHaveLength(3);
    noToolResultWithCallerText(requests[2]!.messages);
    await session.finish();
    expect(turns.filter((t) => t.startsWith("assistant:")).join("|")).not.toContain("Could you");
  });

  it("makes one model request for a plain reply", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([message([text("Sure, go ahead.")], "end_turn")]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const t = await session.handleCallerTurn("Hello.");
    expect(requests).toHaveLength(1);
    expect(t.replies).toEqual(["Sure, go ahead."]);
    await session.finish();
  });

  it("the phone read-back is spoken and stored digit by digit", async () => {
    const { callId, callSid } = await newCall();
    const { client } = fakeClient([
      message(
        [text("Is your number 555-010-0188? Or ending in 0-1-9-0, the one you called from?")],
        "end_turn",
      ),
    ]);
    const turns: string[] = [];
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: "+15550100190",
      client,
      log,
      writeTurn: async (who, t) => void turns.push(`${who}: ${t}`),
    });
    const spoken: string[] = [];
    const t = await session.handleCallerTurn("Hi.", { onText: (d) => spoken.push(d) });
    const digits = "five five five, zero one zero, zero one eight eight";
    const full = "five five five, zero one zero, zero one nine zero";
    expect(spoken.join("")).toContain(`Is your number ${digits}?`);
    expect(spoken.join("")).toContain(full);
    expect(spoken.join("")).not.toMatch(/\d{3}|ending in/);
    expect(t.replies.join(" ")).toBe(spoken.join("").trim());
    await session.finish();
    const said = turns.filter((x) => x.startsWith("assistant:")).join("|");
    expect(said).toContain(digits);
    expect(said).not.toMatch(/\d/);
  });

  it("never speaks or stores narration sentences", async () => {
    const { callId, callSid } = await newCall();
    const { client } = fakeClient([
      message(
        [
          text("The caller asked to speak to a person, so I'll flag this as urgent. "),
          toolUse("escalate_to_human", { reason: "caller_request" }),
        ],
        "tool_use",
      ),
      message(
        [
          text(
            "Someone from the office will call you back. I'll note that down. I'll call save_intake now. Is that right?",
          ),
        ],
        "end_turn",
      ),
    ]);
    const turns: string[] = [];
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: null,
      client,
      log,
      writeTurn: async (who, t) => void turns.push(`${who}: ${t}`),
    });
    const spoken: string[] = [];
    const t = await session.handleCallerTurn("Let me talk to a person.", {
      onText: (d) => spoken.push(d),
    });
    expect(t.replies).toEqual([
      "Someone from the office will call you back. I'll note that down. Is that right?",
    ]);
    expect(spoken.join("")).not.toMatch(/caller asked|save_intake|flag this/);
    await session.finish();
    const said = turns.filter((x) => x.startsWith("assistant:")).join("|");
    expect(said).toContain("I'll note that down.");
    expect(said).not.toMatch(/caller asked|save_intake/);
  });

  it("speaks only text blocks, never thinking or redacted thinking", async () => {
    const { callId, callSid } = await newCall();
    const { client } = fakeClient([
      message(
        [
          { type: "thinking", thinking: "The caller wants a callback.", signature: "sig" } as Block,
          { type: "redacted_thinking", data: "abc" } as Block,
          text("Happy to help."),
        ],
        "end_turn",
      ),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const spoken: string[] = [];
    const t = await session.handleCallerTurn("Hi.", { onText: (d) => spoken.push(d) });
    expect(spoken.join("")).toBe("Happy to help.");
    expect(t.replies).toEqual(["Happy to help."]);
    await session.finish();
  });

  it("still asks the model again when quiet tools fail or the reply is no question", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message(
        [text("Which area is it?"), toolUse("save_intake", { practice_area: "tax law" })],
        "tool_use",
      ),
      message([text("Sorry, one more time?")], "end_turn"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const t = await session.handleCallerTurn("Hi.");
    expect(requests).toHaveLength(2);
    expect(t.replies).toHaveLength(2);
  });

  it("still asks the model again after a question with escalate_to_human", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message(
        [text("Call 911 now?"), toolUse("escalate_to_human", { reason: "immediate_danger" })],
        "tool_use",
      ),
      message([text("Someone from the office will call you back shortly.")], "end_turn"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    await session.handleCallerTurn("He is outside my door.");
    expect(requests).toHaveLength(2);
  });

  it("tail sentence is spoken before the tool input finishes", async () => {
    const { callId, callSid } = await newCall();
    const msg = message(
      [
        text("Thanks, Drew. Can I get your phone number?"),
        toolUse("save_intake", { statedName: "Drew Lane" }),
      ],
      "tool_use",
    );
    const events: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const client: ModelClient = {
      stream() {
        const text: ((d: string) => void)[] = [];
        const blockEnd: (() => void)[] = [];
        return {
          on: (_e: "text", l: (d: string) => void) => text.push(l),
          onTextBlockEnd: (l: () => void) => void blockEnd.push(l),
          finalMessage: async () => {
            text.forEach((l) => l("Thanks, Drew. Can I get "));
            text.forEach((l) => l("your phone number?"));
            blockEnd.forEach((l) => l());
            // The tool input is still streaming: nothing resolves until released.
            await gate;
            events.push("final");
            return msg;
          },
        };
      },
    };
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const turn = session.handleCallerTurn("Drew Lane.", {
      onText: (d) => events.push(`say:${d}`),
    });
    await expect.poll(() => events.length).toBe(2);
    expect(events).toEqual(["say:Thanks, Drew. ", "say:Can I get your phone number?"]);
    release();
    await turn.catch(() => undefined);
    expect(events.indexOf("final")).toBe(2);
  });

  it("no filler before the 911 line", async () => {
    const { callId, callSid } = await newCall();
    const { client } = fakeClient([
      message([toolUse("escalate_to_human", { reason: "immediate_danger" })], "tool_use"),
      message([text("Please hang up and call 911 now.")], "end_turn"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const order: string[] = [];
    await session.handleCallerTurn("He is outside my door.", {
      onText: (d) => order.push(`say:${d}`),
      onBeforeTools: (tools, spoke) => order.push(`filler:${fillerFor(tools, spoke)}`),
    });
    expect(order[0]).toBe("filler:null");
    expect(order.some((o) => o.startsWith("say:Please hang up"))).toBe(true);
    expect(order.filter((o) => o === "filler:Okay.")).toEqual([]);
  });

  it("stops after end_call and ignores later caller turns", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message([text(firm.closingLine), toolUse("end_call", {})], "tool_use"),
      message([toolUse("end_call", {})], "tool_use"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const turn = await session.handleCallerTurn("That's all.");
    expect(turn.ended).toBe(true);
    expect(session.ended).toBe(true);
    // The first end_call is refused once because nothing was arranged.
    expect(requests).toHaveLength(2);
    // The tool result is still appended so the history stays well formed.
    expect(session.messages.at(-1)?.role).toBe("user");
    const after = await session.handleCallerTurn("Hello?");
    expect(after.replies).toEqual([]);
    expect(requests).toHaveLength(2);
  });

  it("refuses the first end_call when nothing was arranged, then lets the second end the call", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message([text(firm.closingLine), toolUse("end_call", {})], "tool_use"),
      message([toolUse("end_call", {})], "tool_use"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const turn = await session.handleCallerTurn("No, that's everything.");
    expect(turn.toolCalls.map((t) => [t.name, t.isError])).toEqual([
      ["end_call", true],
      ["end_call", false],
    ]);
    expect(turn.ended).toBe(true);
    const refusal = session.messages[2]!.content as Anthropic.Beta.BetaToolResultBlockParam[];
    expect(String(refusal[0]!.content)).toContain("callback");
    expect(requests).toHaveLength(2);
  });

  it("does not refuse end_call after a callback was scheduled", async () => {
    const { callId, callSid } = await newCall();
    const { client } = fakeClient([
      message(
        [
          toolUse("schedule_callback", {
            date: "2031-05-13",
            window: "morning",
            target_role: "attorney",
          }),
        ],
        "tool_use",
      ),
      message([text(firm.closingLine), toolUse("end_call", {})], "tool_use"),
    ]);
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: null,
      client,
      log,
      now: () => new Date("2031-05-12T14:00:00Z"),
    });
    const turn = await session.handleCallerTurn("That's everything.");
    expect(turn.toolCalls.map((t) => [t.name, t.isError])).toEqual([
      ["schedule_callback", false],
      ["end_call", false],
    ]);
    expect(turn.ended).toBe(true);
  });

  it("returns invalid tool input to the model as an error instead of running it", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message([toolUse("save_intake", { practice_area: "tax law" })], "tool_use"),
      message([text("Sorry, which area is it?")], "end_turn"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const turn = await session.handleCallerTurn("It's about taxes.");
    expect(turn.toolCalls[0]).toMatchObject({ name: "save_intake", isError: true });
    const results = requests[1]!.messages.at(-1)!
      .content as Anthropic.Beta.BetaToolResultBlockParam[];
    expect(results[0]!.is_error).toBe(true);
  });
});
