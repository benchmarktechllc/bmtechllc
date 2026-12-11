import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq, gte, inArray, lt } from "drizzle-orm";
import {
  bookConsultation,
  createDb,
  escalate,
  generateSlots,
  getCallBySid,
  recordCallStart,
  recordFailure,
  resolveOutcome,
  saveIntake,
  scheduleCallback,
  schema,
} from "../src/db";
import { runMigrations } from "../src/db/migrate";
import { callbackDayProblem, defaultHandlers } from "../src/engine";
import { firm } from "../src/firm.config";

// The outcome table in SPEC.md "Outcomes and tasks", one test per row and the
// multi-row cases, against the Compose Postgres. Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

/** Booking slots for these tests live in May 2031, apart from booking.test.ts. */
const RANGE_START = new Date("2031-05-01T00:00:00Z");
const RANGE_END = new Date("2031-06-01T00:00:00Z");
/** Monday 2031-05-12, 08:00 EDT. */
const NOW = new Date("2031-05-12T12:00:00Z");
const slotConfig = { ...firm, closedDates: [], slotDaysAhead: 2 };
/** 10:00 EDT that day. */
const TEN = new Date("2031-05-12T14:00:00Z");

describe.skipIf(!url)("outcomes and tasks (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];

  async function newCall(callerNumber: string | null = "+15550100181") {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return call.id;
  }

  async function state(callId: string) {
    const [call] = await db().select().from(schema.calls).where(eq(schema.calls.id, callId));
    const tasks = await db()
      .select()
      .from(schema.tasks)
      .where(eq(schema.tasks.callId, callId))
      .orderBy(schema.tasks.createdAt);
    return {
      outcome: call?.outcome ?? null,
      tasks: tasks.map((t) => ({ type: t.type, urgent: t.urgent })).sort(byType),
      notes: Object.fromEntries(tasks.map((t) => [t.type, t.note])),
    };
  }
  async function phoneOf(callId: string) {
    const [c] = await db().select().from(schema.calls).where(eq(schema.calls.id, callId));
    return c?.statedPhone ?? null;
  }
  const byType = (a: { type: string }, b: { type: string }) => a.type.localeCompare(b.type);
  const task = (type: string, urgent = false) => ({ type, urgent });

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

  const book = (callId: string) =>
    bookConsultation(db(), { callId, start: TEN, now: NOW }, slotConfig);

  beforeAll(async () => {
    await runMigrations(db());
  });

  beforeEach(async () => {
    await clearRange();
    await generateSlots(db(), NOW, slotConfig);
  });

  afterAll(async () => {
    await clearRange();
    await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db().delete(schema.leads).where(inArray(schema.leads.firstCallId, callIds));
    await conn!.close();
  });

  // ---- one row at a time ----------------------------------------------

  it("escalation: the caller ID becomes the callback number and the tool says not to ask", async () => {
    const callId = await newCall("+15550100182");
    const out = await defaultHandlers.escalate_to_human(
      { reason: "immediate_danger", summary: "Someone at the door." },
      { db: db(), callId, now: () => NOW },
    );
    const body = JSON.parse(out.content) as { next: string };
    expect(body.next).toContain("Do not ask");
    expect(await phoneOf(callId)).toBe("+15550100182");
  });

  it("escalation with blocked caller ID asks once for a number", async () => {
    const callId = await newCall(null);
    const out = await defaultHandlers.escalate_to_human(
      { reason: "in_custody", summary: "In custody." },
      { db: db(), callId, now: () => NOW },
    );
    expect((JSON.parse(out.content) as { next: string }).next).toContain("ask once");
    expect(await phoneOf(callId)).toBeNull();
  });

  it("escalated: an urgent escalation task with the reason and summary", async () => {
    const callId = await newCall();
    await escalate(db(), { callId, reason: "in_custody", summary: "Brother arrested last night." });
    await resolveOutcome(db(), { callId, endedByAssistant: true });
    const s = await state(callId);
    expect(s.outcome).toBe("escalated");
    expect(s.tasks).toEqual([task("escalation", true)]);
    expect(s.notes.escalation).toBe("in_custody: Brother arrested last night.");
  });

  it("booked: a confirm consultation task", async () => {
    const callId = await newCall();
    expect((await book(callId)).status).toBe("booked");
    await resolveOutcome(db(), { callId, endedByAssistant: true });
    const s = await state(callId);
    expect(s.outcome).toBe("booked");
    expect(s.tasks).toEqual([task("confirm_consultation")]);
  });

  it("callback: a callbacks row and a callback task; a repeat replaces the row", async () => {
    const callId = await newCall();
    await scheduleCallback(db(), {
      callId,
      date: "2031-05-13",
      window: "morning",
      targetRole: "attorney",
    });
    await scheduleCallback(db(), {
      callId,
      date: "2031-05-14",
      window: "afternoon",
      targetRole: "admin_staff",
    });
    await resolveOutcome(db(), { callId, endedByAssistant: true });
    const rows = await db()
      .select()
      .from(schema.callbacks)
      .where(eq(schema.callbacks.callId, callId));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      preferredDate: "2031-05-14",
      window: "afternoon",
      targetRole: "admin_staff",
    });
    const s = await state(callId);
    expect(s.outcome).toBe("callback");
    expect(s.tasks).toEqual([task("callback")]);
  });

  it("failed: an urgent follow-up, only once", async () => {
    const callId = await newCall();
    await recordFailure(db(), callId);
    await recordFailure(db(), callId);
    await resolveOutcome(db(), { callId, endedByAssistant: false });
    const s = await state(callId);
    expect(s.outcome).toBe("failed");
    expect(s.tasks).toEqual([task("follow_up", true)]);
  });

  it("info only: ended normally with a callable number gets a follow-up", async () => {
    const callId = await newCall();
    await saveIntake(db(), callId, { name: "Robin Fake", matterDescription: "A question." });
    expect(await resolveOutcome(db(), { callId, endedByAssistant: true })).toBe("info_only");
    const s = await state(callId);
    expect(s.outcome).toBe("info_only");
    expect(s.tasks).toEqual([task("follow_up")]);
  });

  it("info only: the confirmed number counts when caller ID is blocked", async () => {
    const callId = await newCall(null);
    await saveIntake(db(), callId, { name: "Robin Fake", phone: "555 010 0182" });
    expect(await resolveOutcome(db(), { callId, endedByAssistant: true })).toBe("info_only");
    expect((await state(callId)).tasks).toEqual([task("follow_up")]);
  });

  it("info only: no callable number, no task", async () => {
    const callId = await newCall(null);
    await saveIntake(db(), callId, { name: "Robin Fake" });
    expect(await resolveOutcome(db(), { callId, endedByAssistant: true })).toBe("info_only");
    expect((await state(callId)).tasks).toEqual([]);
  });

  it("info only: a caller who hangs up after giving a name or a matter is not abandoned", async () => {
    const named = await newCall();
    await saveIntake(db(), named, { name: "Robin Fake" });
    expect(await resolveOutcome(db(), { callId: named, endedByAssistant: false })).toBe(
      "info_only",
    );
    const matter = await newCall();
    await saveIntake(db(), matter, { matterDescription: "A dispute with a landlord." });
    expect(await resolveOutcome(db(), { callId: matter, endedByAssistant: false })).toBe(
      "info_only",
    );
  });

  it("abandoned: a hang-up before a name or matter, with caller ID, gets a follow-up", async () => {
    const callId = await newCall();
    // An email alone is neither a name nor a matter.
    await saveIntake(db(), callId, { email: "robin@example.com" });
    expect(await resolveOutcome(db(), { callId, endedByAssistant: false })).toBe("abandoned");
    expect((await state(callId)).tasks).toEqual([task("follow_up")]);
  });

  it("abandoned: no caller ID, no task (a number given aloud doesn't count)", async () => {
    const callId = await newCall(null);
    await saveIntake(db(), callId, { phone: "555 010 0183" });
    expect(await resolveOutcome(db(), { callId, endedByAssistant: false })).toBe("abandoned");
    expect((await state(callId)).tasks).toEqual([]);
  });

  it("resolving twice changes nothing", async () => {
    const callId = await newCall();
    await resolveOutcome(db(), { callId, endedByAssistant: false });
    await resolveOutcome(db(), { callId, endedByAssistant: true });
    const s = await state(callId);
    expect(s.outcome).toBe("abandoned");
    expect(s.tasks).toEqual([task("follow_up")]);
  });

  // ---- more than one row: highest sets the outcome, every task is kept ----

  it("booked then failure: stays booked, adds an urgent follow-up", async () => {
    const callId = await newCall();
    await book(callId);
    await recordFailure(db(), callId);
    await resolveOutcome(db(), { callId, endedByAssistant: false });
    const s = await state(callId);
    expect(s.outcome).toBe("booked");
    expect(s.tasks).toEqual([task("confirm_consultation"), task("follow_up", true)]);
  });

  it("callback then failure: stays callback, adds an urgent follow-up", async () => {
    const callId = await newCall();
    await scheduleCallback(db(), {
      callId,
      date: "2031-05-13",
      window: "anytime",
      targetRole: "attorney",
    });
    await recordFailure(db(), callId);
    await resolveOutcome(db(), { callId, endedByAssistant: false });
    const s = await state(callId);
    expect(s.outcome).toBe("callback");
    expect(s.tasks).toEqual([task("callback"), task("follow_up", true)]);
  });

  it("escalation after booking: escalated, and the booking task stays", async () => {
    const callId = await newCall();
    await book(callId);
    await escalate(db(), { callId, reason: "distressed_or_asked_for_person", summary: "" });
    await resolveOutcome(db(), { callId, endedByAssistant: true });
    const s = await state(callId);
    expect(s.outcome).toBe("escalated");
    expect(s.tasks).toEqual([task("confirm_consultation"), task("escalation", true)]);
    expect(s.notes.escalation).toBe("distressed_or_asked_for_person");
  });

  it("failure then escalation then a second escalation: escalated, one escalation task", async () => {
    const callId = await newCall();
    await recordFailure(db(), callId);
    await escalate(db(), { callId, reason: "immediate_danger", summary: "Threat at the door." });
    await escalate(db(), { callId, reason: "not_understood", summary: "Second try." });
    const s = await state(callId);
    expect(s.outcome).toBe("escalated");
    expect(s.tasks).toEqual([task("escalation", true), task("follow_up", true)]);
    expect(s.notes.escalation).toBe("immediate_danger: Threat at the door.");
  });

  // ---- the tool handlers ----------------------------------------------

  it("schedule_callback refuses a closed day and stores nothing", async () => {
    const callId = await newCall();
    const ctx = { db: db(), callId, now: () => new Date("2026-12-10T15:00:00Z") };
    // Saturday.
    const res = await defaultHandlers.schedule_callback(
      { date: "2026-12-12", window: "morning", target_role: "attorney" },
      ctx,
    );
    expect(res.isError).toBe(true);
    expect(JSON.parse(res.content)).toMatchObject({ next_open_day: "2026-12-14" });
    expect((await state(callId)).outcome).toBeNull();

    const ok = await defaultHandlers.schedule_callback(
      { date: "2026-12-14", window: "morning", target_role: "attorney" },
      ctx,
    );
    expect(ok.isError).toBeFalsy();
    expect(JSON.parse(ok.content)).toMatchObject({ scheduled: true, day: "Monday, December 14" });
    expect((await state(callId)).outcome).toBe("callback");
  });

  it("escalate_to_human reminds about 911 only for danger", async () => {
    const callId = await newCall();
    const ctx = { db: db(), callId, now: () => NOW };
    const danger = await defaultHandlers.escalate_to_human(
      { reason: "immediate_danger", summary: "Threat." },
      ctx,
    );
    expect(danger.content).toContain("nine one one");
    const other = await defaultHandlers.escalate_to_human(
      { reason: "existing_client", summary: "Client." },
      ctx,
    );
    expect(other.content).not.toContain("nine one one");
  });
});

describe("callbackDayProblem", () => {
  // Thursday 2026-12-10, 10:00 in New York.
  const thu = new Date("2026-12-10T15:00:00Z");
  // Thursday 2026-12-10, 18:00 in New York: closed for the day.
  const thuEvening = new Date("2026-12-10T23:00:00Z");

  it("accepts today while open and later office days", () => {
    expect(callbackDayProblem("2026-12-10", thu)).toBeNull();
    expect(callbackDayProblem("2026-12-11", thu)).toBeNull();
    expect(callbackDayProblem("2027-01-08", thu)).toBeNull();
  });

  it("refuses past dates, weekends, closed dates and today after closing, offering the next open day", () => {
    expect(callbackDayProblem("2026-12-09", thu)).toMatchObject({ nextOpenDay: "2026-12-10" });
    expect(callbackDayProblem("2026-12-13", thu)).toMatchObject({ nextOpenDay: "2026-12-14" });
    expect(callbackDayProblem("2026-12-24", thu)).toMatchObject({ nextOpenDay: "2026-12-28" });
    expect(callbackDayProblem("2026-12-25", thu)?.error).toMatch(/closed that day/);
    expect(callbackDayProblem("2026-12-10", thuEvening)).toEqual({
      error: "The office has closed for today.",
      nextOpenDay: "2026-12-11",
    });
  });

  it("refuses dates more than 30 days ahead", () => {
    expect(callbackDayProblem("2027-01-10", thu)).toEqual({
      error: "That is more than 30 days away.",
      nextOpenDay: null,
    });
  });
});
