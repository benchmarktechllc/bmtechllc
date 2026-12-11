import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import {
  appendTurn,
  createDb,
  getCallBySid,
  getSummary,
  recordCallStart,
  saveIntake,
  scheduleCallback,
  schema,
} from "../src/db";
import { runMigrations } from "../src/db/migrate";
import type { EngineLog } from "../src/engine";
import {
  renderConversation,
  SUMMARY_MODEL,
  summarizeCall,
  type SummaryClient,
  type SummaryOutput,
} from "../src/summary";

// Slice 8: one summary per call, claimed before the model call. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

type Params = Parameters<SummaryClient["create"]>[0];

const OUTPUT: SummaryOutput = {
  need: "Wants help with a made-up landlord dispute.",
  urgency: "medium",
  key_facts: ["Callback requested."],
  next_step: "Call back in the requested window.",
  disagreements: [],
};

function reply(
  out: SummaryOutput,
  stop: Anthropic.Beta.BetaStopReason = "end_turn",
): Anthropic.Beta.BetaMessage {
  return {
    id: `msg_${randomUUID()}`,
    type: "message",
    role: "assistant",
    model: SUMMARY_MODEL,
    content: [{ type: "text", text: JSON.stringify(out), citations: null }],
    stop_reason: stop,
    stop_sequence: null,
    stop_details: null,
    usage: { input_tokens: 500, output_tokens: 80 },
  } as unknown as Anthropic.Beta.BetaMessage;
}

/** Answers every request (after `delayMs`) and records each one. */
function fakeSummaryClient(answer: () => Anthropic.Beta.BetaMessage, delayMs = 0) {
  const requests: Params[] = [];
  const client: SummaryClient = {
    async create(params) {
      // As sent on the wire (the output format also carries a parse function).
      requests.push(JSON.parse(JSON.stringify(params)) as Params);
      await new Promise((r) => setTimeout(r, delayMs));
      return answer();
    },
  };
  return { client, requests };
}

const userText = (p: Params) =>
  (p.messages[0]!.content as { type: string; text: string }[]).map((b) => b.text).join("\n");

const log: EngineLog = { info: () => {}, warn: () => {}, error: () => {} };

describe("renderConversation", () => {
  it("labels caller, assistant, phone-system notes and tool calls", () => {
    const text = renderConversation([
      {
        role: "user",
        content: [
          { type: "text", text: "<call_context>\nFirm local time: x\n</call_context>" },
          { type: "text", text: "Hi, I need help." },
        ],
      },
      {
        role: "assistant",
        content: [
          { type: "text", text: "Sure. What's your name?" },
          { type: "tool_use", id: "t1", name: "save_intake", input: { name: "Robin" } },
        ],
      },
      {
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "t1", content: '{"saved":true}' }],
      },
    ]);
    expect(text.split("\n")).toEqual([
      "[phone system] <call_context>",
      "Firm local time: x",
      "</call_context>",
      "Caller: Hi, I need help.",
      "Assistant: Sure. What's your name?",
      '[tool call] save_intake {"name":"Robin"}',
      '[tool result] {"saved":true}',
    ]);
  });
});

describe.skipIf(!url)("post-call summary (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];

  async function newCall() {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber: "+15550100191" });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return { callId: call.id, callSid };
  }

  const conversation: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: [{ type: "text", text: "My landlord kept my deposit." }] },
    { role: "assistant", content: [{ type: "text", text: "I can take your details." }] },
  ];

  const summaryRows = (callId: string) =>
    db().select().from(schema.callSummaries).where(eq(schema.callSummaries.callId, callId));

  beforeAll(async () => {
    await runMigrations(db());
  });

  afterAll(async () => {
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await conn!.close();
  });

  it("socket close and status callback together: one summary, one model call", async () => {
    // Several rounds, with the two workers started in both orders.
    for (let round = 0; round < 6; round++) {
      const { callId, callSid } = await newCall();
      const { client, requests } = fakeSummaryClient(() => reply(OUTPUT), 30);
      const live = () => summarizeCall({ db: db(), client, log, callId, callSid, conversation });
      const backstop = () =>
        summarizeCall({ db: db(), client, log, callId, callSid, conversation: null });
      const results = await Promise.all(round % 2 ? [live(), backstop()] : [backstop(), live()]);

      expect(results.sort()).toEqual(["already_claimed", "done"]);
      expect(requests).toHaveLength(1);
      const rows = await summaryRows(callId);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.status).toBe("done");
    }
  });

  it("from the in-memory conversation: full summary with the conversation and the record", async () => {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeSummaryClient(() => reply(OUTPUT));
    expect(await summarizeCall({ db: db(), client, log, callId, callSid, conversation })).toBe(
      "done",
    );
    const row = (await getSummary(db(), callId))!;
    expect(row).toMatchObject({
      status: "done",
      source: "conversation",
      partial: false,
      need: OUTPUT.need,
      urgency: "medium",
      keyFacts: OUTPUT.key_facts,
      nextStep: OUTPUT.next_step,
      disagreements: [],
      model: SUMMARY_MODEL,
    });
    expect(row.completedAt).toBeInstanceOf(Date);
    const req = requests[0]!;
    expect(req.model).toBe("claude-opus-5-5");
    expect(req.output_config?.effort).toBe("medium");
    expect(req.output_config?.format?.type).toBe("json_schema");
    expect(req.thinking).toBeUndefined();
    expect(req.fallbacks).toBe("default");
    expect(userText(req)).toContain("Caller: My landlord kept my deposit.");
    expect(userText(req)).toContain("<call_record>");
  });

  it("lost conversation on a consent-off call: partial, from intake fields and tool records only", async () => {
    const { callId, callSid } = await newCall();
    await saveIntake(db(), callId, {
      name: "Robin Fake",
      phone: "555 010 0191",
      practiceArea: "other",
      matterDescription: "A made-up deposit dispute.",
    });
    await scheduleCallback(db(), {
      callId,
      date: "2031-05-13",
      window: "morning",
      targetRole: "attorney",
    });
    // A stray turn must not reach the summary once consent is off.
    await appendTurn(db(), callId, "caller", "STRAY TURN TEXT");
    await db()
      .update(schema.calls)
      .set({ transcriptConsent: false })
      .where(eq(schema.calls.id, callId));

    const { client, requests } = fakeSummaryClient(() => reply(OUTPUT));
    expect(
      await summarizeCall({ db: db(), client, log, callId, callSid, conversation: null }),
    ).toBe("done");

    const row = (await getSummary(db(), callId))!;
    expect(row).toMatchObject({ status: "done", source: "records", partial: true });
    const sent = userText(requests[0]!);
    expect(sent).toContain("Not available: the transcript was not saved.");
    expect(sent).toContain("Name given on this call: Robin Fake");
    expect(sent).toContain("Practice area: other");
    expect(sent).toContain("Callback requested: Tuesday, May 13, morning, by attorney");
    expect(sent).toContain("- callback");
    expect(sent).not.toContain("STRAY TURN TEXT");
  });

  it("lost conversation with consent on: uses the stored turns, not partial", async () => {
    const { callId, callSid } = await newCall();
    await appendTurn(db(), callId, "caller", "I was in a made-up fender bender.");
    const { client, requests } = fakeSummaryClient(() => reply(OUTPUT));
    await summarizeCall({ db: db(), client, log, callId, callSid, conversation: null });
    expect(await getSummary(db(), callId)).toMatchObject({
      source: "stored_turns",
      partial: false,
    });
    expect(userText(requests[0]!)).toContain("Caller: I was in a made-up fender bender.");
  });

  it("stores a disagreement with the record's own value and never changes the call or lead", async () => {
    const { callId, callSid } = await newCall();
    await saveIntake(db(), callId, {
      name: "Robin Fake",
      phone: "555 010 0192",
      practiceArea: "family",
      matterDescription: "A made-up car accident.",
    });
    const before = (await db().select().from(schema.calls).where(eq(schema.calls.id, callId)))[0]!;
    const { client } = fakeSummaryClient(() =>
      reply({
        ...OUTPUT,
        disagreements: [
          { field: "practice_area", suggested: "personal_injury", reason: "A car accident." },
        ],
      }),
    );
    await summarizeCall({ db: db(), client, log, callId, callSid, conversation });

    expect((await getSummary(db(), callId))!.disagreements).toEqual([
      {
        field: "practice_area",
        stored: "family",
        suggested: "personal_injury",
        reason: "A car accident.",
      },
    ]);
    const after = (await db().select().from(schema.calls).where(eq(schema.calls.id, callId)))[0]!;
    expect(after).toEqual(before);
    const [lead] = await db().select().from(schema.leads).where(eq(schema.leads.id, after.leadId!));
    expect(lead!.name).toBe("Robin Fake");
  });

  it.each([
    ["an API error", () => Promise.reject(Object.assign(new Error("x"), { name: "APIError" }))],
    ["a refusal", () => Promise.resolve(reply(OUTPUT, "refusal"))],
    ["output cut off", () => Promise.resolve(reply(OUTPUT, "max_tokens"))],
  ])("%s marks the summary failed, and the call is not summarized again", async (_, answer) => {
    const { callId, callSid } = await newCall();
    let calls = 0;
    const client: SummaryClient = {
      create: () => {
        calls++;
        return answer();
      },
    };
    expect(await summarizeCall({ db: db(), client, log, callId, callSid, conversation })).toBe(
      "failed",
    );
    expect(await getSummary(db(), callId)).toMatchObject({ status: "failed", need: null });
    expect(
      await summarizeCall({ db: db(), client, log, callId, callSid, conversation: null }),
    ).toBe("already_claimed");
    expect(calls).toBe(1);
  });

  it("returns no_call for an unknown call without claiming anything", async () => {
    const { client, requests } = fakeSummaryClient(() => reply(OUTPUT));
    expect(
      await summarizeCall({
        db: db(),
        client,
        log,
        callId: randomUUID(),
        callSid: "CA-none",
        conversation: null,
      }),
    ).toBe("no_call");
    expect(requests).toHaveLength(0);
  });
});
