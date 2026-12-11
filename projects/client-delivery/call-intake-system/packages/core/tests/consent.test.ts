import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import {
  appendTurn,
  createDb,
  getCallBySid,
  recordCallStart,
  recordConsentObjection,
  schema,
} from "../src/db";
import { runMigrations } from "../src/db/migrate";
import {
  CallSession,
  defaultHandlers,
  type EngineLog,
  type ModelClient,
  type ToolHandlers,
} from "../src/engine";
import { firm } from "../src/firm.config";

// Slice 6: the caller objects to transcription. Needs DATABASE_URL.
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

function reply(content: Block[], stop: Anthropic.Beta.BetaStopReason) {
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

function fakeClient(responses: Anthropic.Beta.BetaMessage[]): ModelClient {
  return {
    stream() {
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
}

describe.skipIf(!url)("consent objection (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];
  const logLines: string[] = [];
  const line = (o: object, m: string) => logLines.push(JSON.stringify({ ...o, m }));
  const log: EngineLog = { info: line, warn: line, error: line };

  async function newCall(callerNumber = "+15550100191") {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return { callId: call.id, callSid };
  }

  const turnCount = async (callId: string) =>
    (await db().select().from(schema.callTurns).where(eq(schema.callTurns.callId, callId))).length;

  const loadCall = async (callId: string) =>
    (await db().select().from(schema.calls).where(eq(schema.calls.id, callId)))[0]!;

  /** The real handlers, with a turn count taken right after the objection tool returns. */
  function watchedHandlers(callId: string, countsAfter: number[]): ToolHandlers {
    return {
      ...defaultHandlers,
      record_consent_objection: async (input, ctx) => {
        const out = await defaultHandlers.record_consent_objection(input, ctx);
        countsAfter.push(await turnCount(callId));
        return out;
      },
    };
  }

  beforeAll(async () => {
    await runMigrations(db());
  });

  afterAll(async () => {
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db().delete(schema.leads).where(inArray(schema.leads.firstCallId, callIds));
    await conn!.close();
  });

  it("an objection as the caller's first sentence: no turns stored at any point after the tool runs", async () => {
    const { callId, callSid } = await newCall();
    const objection = "Before anything, I don't want this call transcribed.";
    const countsAfter: number[] = [];
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: "+15550100191",
      client: fakeClient([
        reply([toolUse("record_consent_objection", {})], "tool_use"),
        reply([text(`${firm.consentObjectionReply} How can I help you today?`)], "end_turn"),
        reply(
          [
            toolUse("save_intake", {
              practice_area: "family",
              matter_description: "Wants help with a custody schedule.",
            }),
          ],
          "tool_use",
        ),
        reply([text(`Thanks. ${firm.closingLine}`)], "end_turn"),
      ]),
      log,
      handlers: watchedHandlers(callId, countsAfter),
      now: () => new Date("2026-12-10T15:00:00Z"),
    });
    await session.start();
    expect(await turnCount(callId)).toBe(1); // the greeting

    const t1 = await session.handleCallerTurn(objection);
    expect(t1.toolCalls.map((t) => [t.name, t.isError])).toEqual([
      ["record_consent_objection", false],
    ]);
    expect(t1.replies.join(" ")).toContain("not saved");
    expect(t1.replies.join(" ")).not.toMatch(/not processed/i);
    expect(countsAfter).toEqual([0]);
    await session.flush();
    expect(await turnCount(callId)).toBe(0);

    await session.handleCallerTurn("I need help changing my custody schedule.");
    await session.flush();
    expect(await turnCount(callId)).toBe(0);
    await session.finish();
    expect(await turnCount(callId)).toBe(0);

    const call = await loadCall(callId);
    expect(call.transcriptConsent).toBe(false);
    // The call goes on and its intake is kept.
    expect(call.practiceArea).toBe("family");
    // The in-memory conversation still has everything, for the summary.
    expect(JSON.stringify(session.messages)).toContain("custody schedule");

    const logged = logLines.join("\n");
    expect(logged).not.toContain("transcribed");
    expect(logged).not.toContain("custody");
    expect(logged).toContain(callSid);
  });

  it("an objection mid-intake deletes the turns so far and keeps the intake fields", async () => {
    const { callId, callSid } = await newCall("+15550100192");
    const countsAfter: number[] = [];
    const session = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: "+15550100192",
      client: fakeClient([
        reply(
          [
            text("I'm sorry to hear that. What's your full name?"),
            toolUse("save_intake", {
              practice_area: "personal_injury",
              matter_description: "Slipped on a wet floor in a store.",
            }),
          ],
          "tool_use",
        ),
        reply([text("Thanks.")], "end_turn"),
        reply([toolUse("save_intake", { name: "Avery Quill", phone: "+15550100192" })], "tool_use"),
        reply([toolUse("record_consent_objection", {})], "tool_use"),
        reply([text(firm.consentObjectionReply)], "end_turn"),
      ]),
      log,
      handlers: watchedHandlers(callId, countsAfter),
      now: () => new Date("2026-12-10T15:00:00Z"),
    });
    await session.start();
    await session.handleCallerTurn("I slipped on a wet floor at a grocery store.");
    await session.flush();
    expect(await turnCount(callId)).toBeGreaterThan(1);

    await session.handleCallerTurn("Avery Quill. And actually, please don't record this.");
    expect(countsAfter).toEqual([0]);
    await session.handleCallerTurn("Okay, thanks.");
    await session.finish();

    expect(await turnCount(callId)).toBe(0);
    const call = await loadCall(callId);
    expect(call).toMatchObject({
      transcriptConsent: false,
      practiceArea: "personal_injury",
      matterDescription: "Slipped on a wet floor in a store.",
      statedName: "Avery Quill",
    });
    expect(call.leadId).not.toBeNull();
  });

  it("a turn written at the same moment as the objection is never kept", async () => {
    for (let round = 0; round < 10; round++) {
      const { callId } = await newCall("+15550100193");
      await appendTurn(db(), callId, "assistant", "Greeting.");
      const writes = Array.from({ length: 5 }, (_, i) =>
        appendTurn(db(), callId, "caller", `Line ${i}.`),
      );
      const objection = recordConsentObjection(db(), callId);
      await Promise.all([...writes, objection]);
      expect(await turnCount(callId)).toBe(0);
      // Later writes are refused.
      expect(await appendTurn(db(), callId, "caller", "Later.")).toBe(false);
      expect(await turnCount(callId)).toBe(0);
    }
  });
});
