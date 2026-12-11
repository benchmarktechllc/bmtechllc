import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq, gte, inArray, lt } from "drizzle-orm";
import {
  bookConsultation,
  createDb,
  generateSlots,
  getCallBySid,
  openTimes,
  raiseOutcome,
  recordCallStart,
  schema,
  UNHEARD_CONFIRMATION_NOTE,
} from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { CallSession, type EngineLog, type ModelClient } from "../src/engine";
import { firm } from "../src/firm.config";

// Booking against the Compose Postgres. Needs DATABASE_URL. Test slots live in
// March 2031, far past anything the server generates, and are removed after.
const url = process.env.DATABASE_URL;

const RANGE_START = new Date("2031-03-01T00:00:00Z");
const RANGE_END = new Date("2031-04-01T00:00:00Z");
/** Monday 2031-03-10, 08:00 EDT: the office opens at 9. */
const NOW = new Date("2031-03-10T12:00:00Z");
const config = (attorneys: number) => ({
  ...firm,
  closedDates: [],
  consultingAttorneys: attorneys,
  slotDaysAhead: 3,
  minNoticeMinutes: 120,
});
/** 10:00 EDT, the first time past the two-hour notice. */
const TEN = new Date("2031-03-10T14:00:00Z");

describe.skipIf(!url)("consultation booking (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  // A second pool so concurrent bookings really run on separate connections.
  const conn2 = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];

  async function newCall() {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber: "+15550100191" });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return { callId: call.id, callSid };
  }

  async function clearRange() {
    const ids = (
      await db()
        .select({ id: schema.slots.id })
        .from(schema.slots)
        .where(and(gte(schema.slots.startsAt, RANGE_START), lt(schema.slots.startsAt, RANGE_END)))
    ).map((r) => r.id);
    if (ids.length === 0) return;
    await db().delete(schema.consultations).where(inArray(schema.consultations.slotId, ids));
    await db().delete(schema.slots).where(inArray(schema.slots.id, ids));
  }

  const taskOf = async (callId: string) =>
    db().select().from(schema.tasks).where(eq(schema.tasks.callId, callId));
  const outcomeOf = async (callId: string) =>
    (await db().select().from(schema.calls).where(eq(schema.calls.id, callId)))[0]?.outcome;

  beforeAll(async () => {
    await runMigrations(db());
  });

  beforeEach(async () => {
    await clearRange();
  });

  afterAll(async () => {
    await clearRange();
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await conn!.close();
    await conn2!.close();
  });

  it("generates slots idempotently", async () => {
    const first = await generateSlots(db(), NOW, config(2));
    expect(first).toBe(3 * 16 * 2); // Mon-Wed, 16 times a day, 2 attorneys.
    expect(await generateSlots(db(), NOW, config(2))).toBe(0);
  });

  it("offers distinct open times after the notice period, in the firm's timezone", async () => {
    await generateSlots(db(), NOW, config(2));
    const times = await openTimes(db(), { now: NOW }, config(2));
    expect(times).toEqual([
      { start: "2031-03-10T14:00:00.000Z", spoken: "Monday, March 10 at 10:00 AM" },
      { start: "2031-03-10T14:30:00.000Z", spoken: "Monday, March 10 at 10:30 AM" },
      { start: "2031-03-10T15:00:00.000Z", spoken: "Monday, March 10 at 11:00 AM" },
    ]);
    const later = await openTimes(db(), { now: NOW, onOrAfter: "2031-03-12" }, config(2));
    expect(later[0]?.spoken).toBe("Wednesday, March 12 at 9:00 AM");
  });

  it("books one attorney's time once: of two concurrent bookings exactly one succeeds", async () => {
    await generateSlots(db(), NOW, config(1));
    const a = await newCall();
    const b = await newCall();
    const results = await Promise.all([
      bookConsultation(db(), { callId: a.callId, start: TEN, now: NOW }, config(1)),
      bookConsultation(conn2!.db, { callId: b.callId, start: TEN, now: NOW }, config(1)),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual(["booked", "taken"]);
    const lost = results.find((r) => r.status === "taken");
    expect(lost?.status === "taken" && lost.options[0]?.start).toBe("2031-03-10T14:30:00.000Z");
    // The time is no longer offered.
    const times = await openTimes(db(), { now: NOW }, config(1));
    expect(times.map((t) => t.start)).not.toContain(TEN.toISOString());
  });

  it("with two attorneys, two concurrent bookings succeed and a third fails", async () => {
    await generateSlots(db(), NOW, config(2));
    const calls = [await newCall(), await newCall(), await newCall()];
    const pools = [db(), conn2!.db, db()];
    const results = await Promise.all(
      calls.map((c, i) =>
        bookConsultation(pools[i]!, { callId: c.callId, start: TEN, now: NOW }, config(2)),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual(["booked", "booked", "taken"]);
    const winners = calls.filter((_, i) => results[i]!.status === "booked");
    for (const w of winners) {
      expect(await outcomeOf(w.callId)).toBe("booked");
      expect(await taskOf(w.callId)).toMatchObject([
        { type: "confirm_consultation", urgent: false, status: "open", note: null },
      ]);
    }
    const loser = calls.find((_, i) => results[i]!.status === "taken")!;
    expect(await outcomeOf(loser.callId)).toBeNull();
    expect(await taskOf(loser.callId)).toEqual([]);
  });

  it("refuses a time that wasn't offered, and a second booking on the same call", async () => {
    await generateSlots(db(), NOW, config(2));
    const c = await newCall();
    const offPattern = new Date("2031-03-10T14:10:00Z");
    expect(
      (await bookConsultation(db(), { callId: c.callId, start: offPattern, now: NOW }, config(2)))
        .status,
    ).toBe("not_offered");
    const tooSoon = new Date("2031-03-10T13:00:00Z"); // 9:00, inside the notice period.
    expect(
      (await bookConsultation(db(), { callId: c.callId, start: tooSoon, now: NOW }, config(2)))
        .status,
    ).toBe("not_offered");
    expect(
      (
        await bookConsultation(
          db(),
          { callId: c.callId, start: new Date("nonsense"), now: NOW },
          config(2),
        )
      ).status,
    ).toBe("not_offered");

    expect(
      (await bookConsultation(db(), { callId: c.callId, start: TEN, now: NOW }, config(2))).status,
    ).toBe("booked");
    const again = await bookConsultation(
      db(),
      { callId: c.callId, start: new Date("2031-03-10T15:00:00Z"), now: NOW },
      config(2),
    );
    expect(again).toMatchObject({
      status: "already_booked",
      spoken: "Monday, March 10 at 10:00 AM",
    });
    expect(await taskOf(c.callId)).toHaveLength(1);
  });

  it("never lowers an outcome: escalated stays when a booking follows", async () => {
    await generateSlots(db(), NOW, config(2));
    const c = await newCall();
    await raiseOutcome(db(), c.callId, "escalated");
    await bookConsultation(db(), { callId: c.callId, start: TEN, now: NOW }, config(2));
    expect(await outcomeOf(c.callId)).toBe("escalated");
    expect(await taskOf(c.callId)).toMatchObject([{ type: "confirm_consultation" }]);
  });

  // ---- through the engine, with a scripted model ----

  const quiet: EngineLog = { info() {}, warn() {}, error() {} };
  type Block = Anthropic.Beta.BetaContentBlock;
  const text = (t: string) => ({ type: "text", text: t, citations: null }) as Block;
  const toolUse = (name: string, input: unknown) =>
    ({
      type: "tool_use",
      id: `toolu_${randomUUID()}`,
      name,
      input,
      caller: { type: "direct" },
    }) as Block;
  function scripted(
    steps: { content: Block[]; stop: Anthropic.Beta.BetaStopReason }[],
  ): ModelClient {
    return {
      stream() {
        const step = steps.shift();
        if (!step) throw new Error("no scripted response left");
        const listeners: ((d: string) => void)[] = [];
        return {
          on: (_e: "text", l: (d: string) => void) => listeners.push(l),
          finalMessage: async () => {
            for (const b of step.content)
              if (b.type === "text") listeners.forEach((l) => l(b.text));
            return {
              id: `msg_${randomUUID()}`,
              type: "message",
              role: "assistant",
              model: "fake",
              content: step.content,
              stop_reason: step.stop,
              stop_sequence: null,
              stop_details: null,
              usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100 },
            } as unknown as Anthropic.Beta.BetaMessage;
          },
        };
      },
    };
  }

  async function bookingSession() {
    // The engine uses the firm's real config; NOW is a Monday morning, well inside 14 days.
    await generateSlots(db(), NOW);
    const c = await newCall();
    const client = scripted([
      { content: [toolUse("book_consultation", { start: TEN.toISOString() })], stop: "tool_use" },
      { content: [text("You're booked for Monday, March tenth at ten AM.")], stop: "end_turn" },
      { content: [text("Is there anything else?")], stop: "end_turn" },
    ]);
    const session = new CallSession({
      db: db(),
      callId: c.callId,
      callSid: c.callSid,
      callerNumber: "+15550100191",
      client,
      log: quiet,
      now: () => NOW,
      writeTurn: async () => {},
    });
    await session.start();
    await session.handleCallerTurn("Yes, ten o'clock Monday works.");
    return { session, callId: c.callId };
  }

  it("a hang-up right after the booking keeps it, and the task carries the note", async () => {
    const { session, callId } = await bookingSession();
    await session.finish();
    expect(session.bookingConfirmation).toBe("call_ended");
    expect(await outcomeOf(callId)).toBe("booked");
    expect(await taskOf(callId)).toMatchObject([
      { type: "confirm_consultation", note: UNHEARD_CONFIRMATION_NOTE },
    ]);
  });

  it("an interrupted confirmation also gets the note", async () => {
    const { session, callId } = await bookingSession();
    session.interrupted("You're booked for Monday");
    await session.finish();
    expect(session.bookingConfirmation).toBe("partial");
    expect(await taskOf(callId)).toMatchObject([{ note: UNHEARD_CONFIRMATION_NOTE }]);
  });

  it("no note when the caller spoke after hearing the confirmation", async () => {
    const { session, callId } = await bookingSession();
    await session.handleCallerTurn("Great, thanks.");
    await session.finish();
    expect(session.bookingConfirmation).toBe("full");
    expect(await taskOf(callId)).toMatchObject([{ type: "confirm_consultation", note: null }]);
  });
});
