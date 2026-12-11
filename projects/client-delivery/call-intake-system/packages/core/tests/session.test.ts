import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asc, eq, inArray } from "drizzle-orm";
import { createDb, getCallBySid, recordCallStart, schema } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { CallSession, type EngineLog, type ModelClient, type StreamParams } from "../src/engine";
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

  it("ends the turn after a question plus quiet tools, and sends the results with the caller's next words", async () => {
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
    const t1 = await session.handleCallerTurn("I hurt my shoulder.");
    expect(t1.replies).toEqual(["I'm sorry about that. May I have your full name?"]);
    expect(t1.toolCalls.map((t) => t.name)).toEqual(["save_intake"]);
    expect(requests).toHaveLength(1);
    expect(session.messages.at(-1)?.role).toBe("assistant");

    await session.handleCallerTurn("Robin Fake.");
    expect(requests).toHaveLength(2);
    const sent = requests[1]!.messages;
    expect(sent.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    const last = sent[2]!.content as Anthropic.Beta.BetaContentBlockParam[];
    expect(last.map((b) => b.type)).toEqual(["tool_result", "text"]);
    const use = (sent[1]!.content as Block[]).find((b) => b.type === "tool_use") as { id: string };
    expect((last[0] as { tool_use_id: string }).tool_use_id).toBe(use.id);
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

  it("stops after end_call and ignores later caller turns", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient([
      message([text(firm.closingLine), toolUse("end_call", {})], "tool_use"),
    ]);
    const session = new CallSession({ db: db(), callId, callSid, callerNumber: null, client, log });
    const turn = await session.handleCallerTurn("That's all.");
    expect(turn.ended).toBe(true);
    expect(session.ended).toBe(true);
    expect(requests).toHaveLength(1);
    // The tool result is still appended so the history stays well formed.
    expect(session.messages.at(-1)?.role).toBe("user");
    const after = await session.handleCallerTurn("Hello?");
    expect(after.replies).toEqual([]);
    expect(requests).toHaveLength(1);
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
