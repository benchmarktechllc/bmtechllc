import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import {
  callbackDue,
  createDb,
  getCallBySid,
  getCallDetail,
  listCalls,
  listOpenTasks,
  markTaskDone,
  recordCallStart,
  recordConsentObjection,
  schema,
  seedStaff,
} from "../src/db";
import { runMigrations } from "../src/db/migrate";

// Work queue, calls list, call detail and mark done (Slice 9). Needs DATABASE_URL.
const url = process.env.DATABASE_URL;

describe("callbackDue", () => {
  it("starts morning at opening and afternoon at noon, firm time", () => {
    // Monday 2031-03-17, EDT (UTC-4).
    expect(callbackDue("2031-03-17", "morning").toISOString()).toBe("2031-03-17T13:00:00.000Z");
    expect(callbackDue("2031-03-17", "anytime").toISOString()).toBe("2031-03-17T13:00:00.000Z");
    expect(callbackDue("2031-03-17", "afternoon").toISOString()).toBe("2031-03-17T16:00:00.000Z");
  });
});

describe.skipIf(!url)("dashboard queries (Postgres)", () => {
  const conn = url ? createDb(url) : undefined;
  const db = () => conn!.db;
  const callIds: string[] = [];
  const slotIds: string[] = [];
  const staffEmail = `staff-${randomUUID()}@gavelhead.test`;
  let staffId = "";

  async function newCall(callerNumber: string | null = "+15550100191") {
    const callSid = `CA-test-${randomUUID()}`;
    await recordCallStart(db(), { callSid, callerNumber });
    const call = (await getCallBySid(db(), callSid))!;
    callIds.push(call.id);
    return call.id;
  }

  async function addTask(
    callId: string,
    type: (typeof schema.taskType.enumValues)[number],
    urgent: boolean,
    createdAt: Date,
    note: string | null = null,
  ) {
    const [row] = await db()
      .insert(schema.tasks)
      .values({ callId, type, urgent, createdAt, note })
      .returning({ id: schema.tasks.id });
    return row!.id;
  }

  beforeAll(async () => {
    await runMigrations(db());
    const ids = await seedStaff(
      db(),
      [{ name: "Test Staffer", email: staffEmail }],
      "test-password-123",
    );
    staffId = ids.get(staffEmail)!;
  });

  afterAll(async () => {
    if (callIds.length) await db().delete(schema.calls).where(inArray(schema.calls.id, callIds));
    if (slotIds.length) await db().delete(schema.slots).where(inArray(schema.slots.id, slotIds));
    await db().delete(schema.staffUsers).where(eq(schema.staffUsers.email, staffEmail));
    await conn!.close();
  });

  it("orders open tasks urgent first, then by due time", async () => {
    const t0 = new Date("2031-03-10T12:00:00Z");
    const booked = await newCall();
    const [slot] = await db()
      .insert(schema.slots)
      .values({
        startsAt: new Date("2031-03-20T14:00:00Z"),
        endsAt: new Date("2031-03-20T14:30:00Z"),
        attorney: 1,
      })
      .returning({ id: schema.slots.id });
    slotIds.push(slot!.id);
    await db().insert(schema.consultations).values({ slotId: slot!.id, callId: booked });
    const confirm = await addTask(booked, "confirm_consultation", false, t0);

    const cb = await newCall();
    await db().insert(schema.callbacks).values({
      callId: cb,
      preferredDate: "2031-03-17",
      window: "morning",
      targetRole: "attorney",
    });
    const callback = await addTask(cb, "callback", false, new Date(t0.getTime() + 60_000));

    const failed = await newCall();
    const followUp = await addTask(failed, "follow_up", false, new Date(t0.getTime() + 120_000));
    const escalation = await addTask(
      failed,
      "escalation",
      true,
      new Date(t0.getTime() + 180_000),
      "custody",
    );

    const mine = (await listOpenTasks(db())).filter((i) => callIds.includes(i.callId));
    // Urgent first; then follow-up (due when created, 2031-03-10), callback
    // (2031-03-17 09:00), consultation (2031-03-20 10:00).
    expect(mine.map((i) => i.taskId)).toEqual([escalation, followUp, callback, confirm]);
    expect(mine[0]?.note).toBe("custody");
    expect(mine.find((i) => i.taskId === confirm)?.dueAt.toISOString()).toBe(
      "2031-03-20T14:00:00.000Z",
    );
  });

  it("shows the caller's name and practice area, and the summary urgency", async () => {
    const callId = await newCall("+15550100192");
    await db()
      .update(schema.calls)
      .set({ statedName: "Jordan Testcaller", practiceArea: "family" })
      .where(eq(schema.calls.id, callId));
    await db()
      .insert(schema.callSummaries)
      .values({ callId, status: "done", source: "conversation", urgency: "high" });
    const taskId = await addTask(callId, "follow_up", false, new Date());
    const item = (await listOpenTasks(db())).find((i) => i.taskId === taskId)!;
    expect(item).toMatchObject({
      callerName: "Jordan Testcaller",
      callerPhone: "+15550100192",
      practiceArea: "family",
      urgency: "high",
    });
    const listed = (await listCalls(db())).find((c) => c.callId === callId)!;
    expect(listed).toMatchObject({
      urgency: "high",
      openTasks: 1,
      callerName: "Jordan Testcaller",
    });
  });

  it("mark done removes the task from the queue and records who and when", async () => {
    const callId = await newCall();
    const taskId = await addTask(callId, "follow_up", false, new Date());
    const when = new Date("2031-03-10T15:04:00Z");
    expect(await markTaskDone(db(), taskId, staffId, when)).toBe(true);
    // The first click wins; a second one changes nothing.
    expect(await markTaskDone(db(), taskId, staffId, new Date())).toBe(false);
    expect((await listOpenTasks(db())).some((i) => i.taskId === taskId)).toBe(false);
    const detail = (await getCallDetail(db(), callId))!;
    expect(detail.tasks[0]).toMatchObject({
      status: "done",
      doneBy: "Test Staffer",
      doneAt: when,
    });
  });

  it("lists calls newest first", async () => {
    const older = await newCall();
    const newer = await newCall();
    await db()
      .update(schema.calls)
      .set({ startedAt: new Date("2031-03-01T00:00:00Z") })
      .where(eq(schema.calls.id, older));
    await db()
      .update(schema.calls)
      .set({ startedAt: new Date("2031-03-02T00:00:00Z"), outcome: "booked" })
      .where(eq(schema.calls.id, newer));
    const ids = (await listCalls(db(), 10_000)).map((c) => c.callId);
    expect(ids.indexOf(newer)).toBeLessThan(ids.indexOf(older));
  });

  it("call detail has no transcript once consent is off", async () => {
    const callId = await newCall();
    await db()
      .insert(schema.callTurns)
      .values({ callId, seq: 0, speaker: "assistant", text: "Synthetic greeting" });
    expect((await getCallDetail(db(), callId))!.turns).toHaveLength(1);
    await recordConsentObjection(db(), callId);
    const detail = (await getCallDetail(db(), callId))!;
    expect(detail.call.transcriptConsent).toBe(false);
    expect(detail.turns).toBeNull();
  });

  it("returns null for an unknown call", async () => {
    expect(await getCallDetail(db(), randomUUID())).toBeNull();
  });
});
