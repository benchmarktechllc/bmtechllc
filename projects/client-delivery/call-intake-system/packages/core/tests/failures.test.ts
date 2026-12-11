import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { createDb, getCallBySid, recordCallStart, schema } from "../src/db";
import { runMigrations } from "../src/db/migrate";
import {
  CallSession,
  defaultHandlers,
  echoContent,
  failingModelClient,
  type EngineLog,
  type ModelClient,
  type SessionOptions,
  type StreamParams,
} from "../src/engine";
import { firm } from "../src/firm.config";

// Fault injection for every failure trigger (SPEC.md Caller loop step 6), with
// a scripted model against the Compose Postgres. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

type Block = Anthropic.Beta.BetaContentBlock;
const text = (t: string) => ({ type: "text", text: t, citations: null }) as Block;
const toolUse = (name: string, input: unknown) =>
  ({ type: "tool_use", id: `toolu_${randomUUID()}`, name, input }) as Block;
const fallbackBlock = () =>
  ({
    type: "fallback",
    from: { model: "claude-sonnet-5-5" },
    to: { model: "claude-sonnet-5" },
    trigger: { type: "refusal", category: "cyber" },
  }) as unknown as Block;

function message(
  content: Block[],
  stop: Anthropic.Beta.BetaStopReason,
  extra: Record<string, unknown> = {},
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
    ...extra,
  } as unknown as Anthropic.Beta.BetaMessage;
}

/** A scripted step: a response, an API error, or a request that never answers. */
type Step = Anthropic.Beta.BetaMessage | { throws: Error } | "hang";

function fakeClient(script: Step[]) {
  const requests: StreamParams[] = [];
  const client: ModelClient = {
    stream(params, options) {
      requests.push(structuredClone(params));
      const step = script.shift();
      if (!step) throw new Error("no scripted response left");
      const listeners: ((d: string) => void)[] = [];
      return {
        on: (_e: "text", l: (d: string) => void) => listeners.push(l),
        finalMessage: async () => {
          if (step === "hang") {
            await new Promise<void>((resolve) =>
              options?.signal?.addEventListener("abort", () => resolve()),
            );
            throw Object.assign(new Error("Request was aborted."), { name: "AbortError" });
          }
          if ("throws" in step) throw step.throws;
          for (const b of step.content) if (b.type === "text") listeners.forEach((l) => l(b.text));
          return step;
        },
      };
    },
  };
  return { client, requests };
}

describe.skipIf(!url)("failure fallback (fault injection, Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];
  const logLines: Record<string, unknown>[] = [];
  const log: EngineLog = {
    info: (o, m) => logLines.push({ ...o, msg: m }),
    warn: (o, m) => logLines.push({ ...o, msg: m }),
    error: (o, m) => logLines.push({ ...o, msg: m }),
  };
  let dir = "";

  async function newCall() {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber: "+15550100171" });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return { callId: call.id, callSid };
  }

  async function session(script: Step[], opts: Partial<SessionOptions> = {}) {
    const { callId, callSid } = await newCall();
    const { client, requests } = fakeClient(script);
    const s = new CallSession({
      db: db(),
      callId,
      callSid,
      callerNumber: "+15550100171",
      client,
      log,
      requestTimeoutMs: 200,
      fallbackFile: join(dir, `${callSid}.jsonl`),
      ...opts,
    });
    await s.start();
    return { s, callId, callSid, requests };
  }

  /** A turn with the hooks the phone uses; returns what would be spoken. */
  async function turn(s: CallSession, line: string) {
    let spoken = "";
    const result = await s.handleCallerTurn(line, { onText: (d) => (spoken += d) });
    return { result, spoken };
  }

  async function state(callId: string) {
    const [call] = await db().select().from(schema.calls).where(eq(schema.calls.id, callId));
    const tasks = await db().select().from(schema.tasks).where(eq(schema.tasks.callId, callId));
    return {
      outcome: call?.outcome ?? null,
      tasks: tasks.map((t) => `${t.type}${t.urgent ? "!" : ""}`).sort(),
    };
  }

  /** Every trigger ends the same way: the line spoken, the call over, failed + urgent follow-up. */
  async function expectFallback(
    run: Awaited<ReturnType<typeof session>>,
    got: Awaited<ReturnType<typeof turn>>,
    reason: string,
  ) {
    expect(got.result.failed).toBe(reason);
    expect(got.result.ended).toBe(true);
    expect(got.result.replies.at(-1)).toBe(firm.fallbackLine);
    expect(got.spoken.endsWith(firm.fallbackLine)).toBe(true);
    expect(run.s.ended).toBe(true);
    await run.s.finish();
    expect(await state(run.callId)).toEqual({ outcome: "failed", tasks: ["follow_up!"] });
    // The line is stored as what the caller heard last.
    const turns = await db()
      .select()
      .from(schema.callTurns)
      .where(eq(schema.callTurns.callId, run.callId))
      .orderBy(schema.callTurns.seq);
    expect(turns.at(-1)).toMatchObject({ speaker: "assistant", text: firm.fallbackLine });
    // Later caller turns are ignored.
    expect((await run.s.handleCallerTurn("Hello?")).replies).toEqual([]);
  }

  beforeAll(async () => {
    await runMigrations(db());
    dir = await mkdtemp(join(tmpdir(), "intake-fallback-"));
  });

  afterAll(async () => {
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await rm(dir, { recursive: true, force: true });
    await conn!.close();
  });

  it("model error: an API error that isn't the caller's interruption", async () => {
    const run = await session([
      { throws: Object.assign(new Error("Overloaded"), { name: "InternalServerError" }) },
    ]);
    await expectFallback(run, await turn(run.s, "Hi, I need a lawyer."), "model_error");
  });

  it("demo fault switch: the failing client takes the real model_error path", async () => {
    const run = await session([], { client: failingModelClient });
    const got = await turn(run.s, "Hi, I need a lawyer.");
    await expectFallback(run, got, "model_error");
    expect(logLines).toContainEqual(
      expect.objectContaining({ msg: "engine: model_error", errName: "SimulatedModelFailure" }),
    );
  });

  it("timeout: a request past its deadline", async () => {
    const run = await session(["hang"]);
    const started = performance.now();
    const got = await turn(run.s, "Hi, I need a lawyer.");
    expect(performance.now() - started).toBeLessThan(2_000);
    await expectFallback(run, got, "model_timeout");
  });

  it("refusal: a decline the server-side fallback didn't rescue, after partial text", async () => {
    const run = await session([message([text("I can help you")], "refusal")]);
    const got = await turn(run.s, "Hi.");
    expect(got.result.refused).toBe(true);
    expect(got.result.replies).toEqual([firm.fallbackLine]);
    expect(got.spoken).toBe(`I can help you${firm.fallbackLine}`);
    await expectFallback(run, got, "refusal");
  });

  it("database error mid-call: a tool handler that throws", async () => {
    const run = await session(
      [
        message(
          [text("Let me note that."), toolUse("save_intake", { name: "Robin Fake" })],
          "tool_use",
        ),
      ],
      {
        handlers: {
          ...defaultHandlers,
          save_intake: async () => {
            throw Object.assign(new Error("connection refused"), { code: "ECONNREFUSED" });
          },
        },
      },
    );
    const got = await turn(run.s, "I'm Robin Fake.");
    expect(got.result.toolCalls).toEqual([
      { name: "save_intake", input: { name: "Robin Fake" }, isError: true },
    ]);
    await expectFallback(run, got, "tool_error");
  });

  it("database error mid-call: a failed transcript write plays the line at the next turn", async () => {
    let failWrites = false;
    const writes: string[] = [];
    const run = await session([message([text("Sure, what's your name?")], "end_turn")], {
      writeTurn: async (_who, t) => {
        if (failWrites) throw new Error("write failed");
        writes.push(t);
      },
    });
    failWrites = true;
    const first = await turn(run.s, "Hi.");
    expect(first.result.failed).toBeNull();
    await run.s.flush();
    const second = await turn(run.s, "Robin.");
    expect(second.result.failed).toBe("transcript_write");
    expect(second.spoken).toBe(firm.fallbackLine);
    await run.s.finish();
    expect(await state(run.callId)).toEqual({ outcome: "failed", tasks: ["follow_up!"] });
  });

  it("a failed transcript write and a hang-up before the next turn still leaves the task", async () => {
    const run = await session([message([text("Sure, what's your name?")], "end_turn")], {
      writeTurn: async () => {
        throw new Error("write failed");
      },
    });
    await turn(run.s, "Hi.");
    await run.s.finish();
    expect(run.s.failure).toBe("transcript_write");
    expect(await state(run.callId)).toEqual({ outcome: "failed", tasks: ["follow_up!"] });
  });

  it("database down: the task goes to the fallback file, logged by call SID, no transcript text", async () => {
    const run = await session([{ throws: new Error("Overloaded") }], {
      recordFailure: async () => {
        throw Object.assign(new Error("connection refused"), { code: "ECONNREFUSED" });
      },
      resolveOutcome: async () => {},
    });
    const got = await turn(run.s, "My secret story.");
    expect(got.result.failed).toBe("model_error");
    await run.s.finish();
    const lines = (await readFile(join(dir, `${run.callSid}.jsonl`), "utf8")).trim().split("\n");
    expect(lines.map((l) => JSON.parse(l))).toEqual([
      expect.objectContaining({
        callSid: run.callSid,
        callId: run.callId,
        type: "follow_up",
        urgent: true,
        reason: "model_error",
      }),
    ]);
    const logged = logLines.find(
      (l) => l.msg === "engine: failure task written to fallback file" && l.callSid === run.callSid,
    );
    expect(logged).toBeDefined();
    expect(JSON.stringify(logLines)).not.toContain("secret story");
    expect(lines.join("")).not.toContain("secret story");
  });

  it("silence: fail() speaks nothing itself, returns the line once, and stores the task", async () => {
    const run = await session([]);
    expect(run.s.fail("silence")).toBe(firm.fallbackLine);
    expect(run.s.fail("silence")).toBeNull();
    await run.s.finish();
    expect(await state(run.callId)).toEqual({ outcome: "failed", tasks: ["follow_up!"] });
  });

  it("the turn limit: a model that keeps calling tools gets the fallback, not silence", async () => {
    const loop = () => message([toolUse("get_available_slots", {})], "tool_use");
    const run = await session([loop(), loop()], {
      maxRequestsPerTurn: 2,
      handlers: {
        ...defaultHandlers,
        get_available_slots: async () => ({ content: "{}" }),
      },
    });
    await expectFallback(run, await turn(run.s, "Any times?"), "turn_limit");
  });

  it("callback then failure: outcome stays callback, and both tasks exist", async () => {
    const run = await session(
      [
        message(
          [
            toolUse("schedule_callback", {
              date: "2026-12-11",
              window: "morning",
              target_role: "attorney",
            }),
          ],
          "tool_use",
        ),
        { throws: new Error("Overloaded") },
      ],
      { now: () => new Date("2026-12-10T15:00:00Z") },
    );
    const got = await turn(run.s, "Call me tomorrow morning.");
    expect(got.result.failed).toBe("model_error");
    await run.s.finish();
    expect(await state(run.callId)).toEqual({
      outcome: "callback",
      tasks: ["callback", "follow_up!"],
    });
  });

  it("an interruption is not a failure", async () => {
    const run = await session(["hang"], { requestTimeoutMs: 5_000 });
    const abort = new AbortController();
    const pending = run.s.handleCallerTurn("Hi.", { signal: abort.signal });
    setTimeout(() => abort.abort(), 20);
    const result = await pending;
    expect(result.interrupted).toBe(true);
    expect(result.failed).toBeNull();
    expect(run.s.ended).toBe(false);
  });

  it("a refusal rescued by the server-side fallback continues the call normally", async () => {
    const declinedTool = toolUse("save_intake", { name: "Declined Partial" });
    const rescued = message(
      [
        text("Sure, I can "),
        declinedTool,
        fallbackBlock(),
        text("help with that. What's your name?"),
      ],
      "end_turn",
      {
        model: "claude-sonnet-5",
        usage: {
          input_tokens: 10,
          output_tokens: 5,
          cache_read_input_tokens: 0,
          iterations: [{ type: "message" }, { type: "fallback_message" }],
        },
      },
    );
    let saved = 0;
    const run = await session([rescued, message([text("Thanks, Robin.")], "end_turn")], {
      handlers: {
        ...defaultHandlers,
        save_intake: async () => {
          saved++;
          return { content: "{}" };
        },
      },
    });
    const first = await turn(run.s, "I need help.");
    expect(first.result.failed).toBeNull();
    expect(first.result.ended).toBe(false);
    expect(first.result.replies).toEqual(["Sure, I can help with that. What's your name?"]);
    // The declined model's tool call is neither run nor echoed; the fallback block stays in place.
    expect(saved).toBe(0);
    const echoed = run.s.messages[1]!.content as Block[];
    expect(echoed.map((b) => b.type)).toEqual(["text", "fallback", "text"]);
    expect(
      logLines.some(
        (l) => l.msg === "engine: model response" && l.callSid === run.callSid && l.fallbackServed,
      ),
    ).toBe(true);

    const second = await turn(run.s, "Robin.");
    expect(second.result.replies).toEqual(["Thanks, Robin."]);
    expect(run.requests[1]!.messages[1]).toEqual({ role: "assistant", content: echoed });
    await run.s.finish();
    expect((await state(run.callId)).outcome).not.toBe("failed");
  });

  it("every request asks for the server-side fallback", async () => {
    const run = await session([message([text("Hello.")], "end_turn")]);
    await turn(run.s, "Hi.");
    expect(run.requests[0]).toMatchObject({
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
  });
});

describe("echoContent", () => {
  it("keeps content without a fallback block as it is", () => {
    const content = [text("Hi."), toolUse("end_call", {})];
    expect(echoContent(content)).toBe(content);
  });

  it("drops tool calls and thinking before the last fallback block only", () => {
    const thinking = { type: "thinking", thinking: "", signature: "x" } as unknown as Block;
    const after = toolUse("save_intake", {});
    const out = echoContent([
      thinking,
      text("a"),
      toolUse("save_intake", {}),
      fallbackBlock(),
      text("b"),
      after,
    ]);
    expect(out.map((b) => b.type)).toEqual(["text", "fallback", "text", "tool_use"]);
    expect(out.at(-1)).toBe(after);
  });
});
