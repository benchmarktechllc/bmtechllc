import { and, asc, desc, eq, sql } from "drizzle-orm";
import { officeHoursOn, zonedTimeToUtc } from "../clock";
import { firm } from "../firm.config";
import type { Db } from "./index";
import * as schema from "./schema";
import type { SummaryDisagreement } from "./schema";

export type TaskType = (typeof schema.taskType.enumValues)[number];
export type Urgency = (typeof schema.summaryUrgency.enumValues)[number];
type CallbackWindow = (typeof schema.callbackWindow.enumValues)[number];

/** Start of a callback window on a local date: office opening (or 09:00), or 12:00 for afternoon. */
export function callbackDue(preferredDate: string, window: CallbackWindow): Date {
  const open = officeHoursOn(preferredDate)?.open ?? 9 * 60;
  const minutes = window === "afternoon" ? Math.max(open, 12 * 60) : open;
  return zonedTimeToUtc(preferredDate, minutes, firm.timezone);
}

export interface QueueItem {
  taskId: string;
  type: TaskType;
  urgent: boolean;
  note: string | null;
  createdAt: Date;
  /**
   * When the work is due: the consultation start for "confirm consultation",
   * the start of the requested window for "callback", otherwise when the task
   * was created (escalations and follow-ups are due now).
   */
  dueAt: Date;
  callId: string;
  callStartedAt: Date;
  /** Lead name, else the name given on the call, else null. */
  callerName: string | null;
  callerPhone: string | null;
  practiceArea: string | null;
  /** From the post-call summary, once it exists. */
  urgency: Urgency | null;
}

/** Open tasks: urgent first, then by due time, then oldest first. */
export async function listOpenTasks(db: Db): Promise<QueueItem[]> {
  const rows = await db
    .select({
      taskId: schema.tasks.id,
      type: schema.tasks.type,
      urgent: schema.tasks.urgent,
      note: schema.tasks.note,
      createdAt: schema.tasks.createdAt,
      callId: schema.calls.id,
      callStartedAt: schema.calls.startedAt,
      leadName: schema.leads.name,
      leadPhone: schema.leads.phone,
      statedName: schema.calls.statedName,
      statedPhone: schema.calls.statedPhone,
      callerNumber: schema.calls.callerNumber,
      practiceArea: schema.calls.practiceArea,
      urgency: schema.callSummaries.urgency,
      slotStart: schema.slots.startsAt,
      cbDate: schema.callbacks.preferredDate,
      cbWindow: schema.callbacks.window,
    })
    .from(schema.tasks)
    .innerJoin(schema.calls, eq(schema.calls.id, schema.tasks.callId))
    .leftJoin(schema.leads, eq(schema.leads.id, schema.calls.leadId))
    .leftJoin(schema.callSummaries, eq(schema.callSummaries.callId, schema.calls.id))
    .leftJoin(schema.consultations, eq(schema.consultations.callId, schema.calls.id))
    .leftJoin(schema.slots, eq(schema.slots.id, schema.consultations.slotId))
    .leftJoin(schema.callbacks, eq(schema.callbacks.callId, schema.calls.id))
    .where(eq(schema.tasks.status, "open"));

  const items: QueueItem[] = rows.map((r) => {
    let dueAt = r.createdAt;
    if (r.type === "confirm_consultation" && r.slotStart) dueAt = r.slotStart;
    if (r.type === "callback" && r.cbDate && r.cbWindow) dueAt = callbackDue(r.cbDate, r.cbWindow);
    return {
      taskId: r.taskId,
      type: r.type,
      urgent: r.urgent,
      note: r.note,
      createdAt: r.createdAt,
      dueAt,
      callId: r.callId,
      callStartedAt: r.callStartedAt,
      callerName: r.leadName ?? r.statedName,
      callerPhone: r.leadPhone ?? r.statedPhone ?? r.callerNumber,
      practiceArea: r.practiceArea,
      urgency: r.urgency,
    };
  });
  return items.sort(
    (a, b) =>
      Number(b.urgent) - Number(a.urgent) ||
      a.dueAt.getTime() - b.dueAt.getTime() ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );
}

export interface CallListItem {
  callId: string;
  startedAt: Date;
  endedAt: Date | null;
  outcome: string | null;
  urgency: Urgency | null;
  callerName: string | null;
  callerPhone: string | null;
  practiceArea: string | null;
  openTasks: number;
}

/** Calls, newest first. */
export async function listCalls(db: Db, limit = 200): Promise<CallListItem[]> {
  const openTasks = sql<number>`(select count(*)::int from ${schema.tasks}
    where ${schema.tasks.callId} = ${schema.calls.id} and ${schema.tasks.status} = 'open')`;
  const rows = await db
    .select({
      callId: schema.calls.id,
      startedAt: schema.calls.startedAt,
      endedAt: schema.calls.endedAt,
      outcome: schema.calls.outcome,
      urgency: schema.callSummaries.urgency,
      leadName: schema.leads.name,
      leadPhone: schema.leads.phone,
      statedName: schema.calls.statedName,
      statedPhone: schema.calls.statedPhone,
      callerNumber: schema.calls.callerNumber,
      practiceArea: schema.calls.practiceArea,
      openTasks,
    })
    .from(schema.calls)
    .leftJoin(schema.leads, eq(schema.leads.id, schema.calls.leadId))
    .leftJoin(schema.callSummaries, eq(schema.callSummaries.callId, schema.calls.id))
    .orderBy(desc(schema.calls.startedAt))
    .limit(limit);
  return rows.map((r) => ({
    callId: r.callId,
    startedAt: r.startedAt,
    endedAt: r.endedAt,
    outcome: r.outcome,
    urgency: r.urgency,
    callerName: r.leadName ?? r.statedName,
    callerPhone: r.leadPhone ?? r.statedPhone ?? r.callerNumber,
    practiceArea: r.practiceArea,
    openTasks: r.openTasks,
  }));
}

export interface CallDetail {
  call: typeof schema.calls.$inferSelect;
  lead: typeof schema.leads.$inferSelect | null;
  summary: {
    status: "pending" | "done" | "failed";
    partial: boolean;
    need: string | null;
    urgency: Urgency | null;
    keyFacts: string[];
    nextStep: string | null;
    disagreements: SummaryDisagreement[];
  } | null;
  consultation: { startsAt: Date; endsAt: Date; attorney: number } | null;
  callback: typeof schema.callbacks.$inferSelect | null;
  tasks: {
    id: string;
    type: TaskType;
    urgent: boolean;
    status: "open" | "done";
    note: string | null;
    createdAt: Date;
    doneAt: Date | null;
    /** Staff name, or the stored id if that user no longer exists. */
    doneBy: string | null;
  }[];
  /** Null when the caller objected to transcription (consent off). */
  turns: { seq: number; speaker: "caller" | "assistant"; text: string; createdAt: Date }[] | null;
}

export async function getCallDetail(db: Db, callId: string): Promise<CallDetail | null> {
  const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
  if (!call) return null;

  const [lead, summaryRow, consultation, callback, taskRows, turns] = await Promise.all([
    call.leadId
      ? db
          .select()
          .from(schema.leads)
          .where(eq(schema.leads.id, call.leadId))
          .then((r) => r[0] ?? null)
      : Promise.resolve(null),
    db
      .select()
      .from(schema.callSummaries)
      .where(eq(schema.callSummaries.callId, callId))
      .then((r) => r[0] ?? null),
    db
      .select({
        startsAt: schema.slots.startsAt,
        endsAt: schema.slots.endsAt,
        attorney: schema.slots.attorney,
      })
      .from(schema.consultations)
      .innerJoin(schema.slots, eq(schema.slots.id, schema.consultations.slotId))
      .where(eq(schema.consultations.callId, callId))
      .then((r) => r[0] ?? null),
    db
      .select()
      .from(schema.callbacks)
      .where(eq(schema.callbacks.callId, callId))
      .then((r) => r[0] ?? null),
    db
      .select({
        id: schema.tasks.id,
        type: schema.tasks.type,
        urgent: schema.tasks.urgent,
        status: schema.tasks.status,
        note: schema.tasks.note,
        createdAt: schema.tasks.createdAt,
        doneAt: schema.tasks.doneAt,
        doneById: schema.tasks.doneBy,
        doneByName: schema.staffUsers.name,
      })
      .from(schema.tasks)
      .leftJoin(schema.staffUsers, eq(schema.staffUsers.id, schema.tasks.doneBy))
      .where(eq(schema.tasks.callId, callId))
      .orderBy(desc(schema.tasks.urgent), asc(schema.tasks.createdAt)),
    call.transcriptConsent
      ? db
          .select({
            seq: schema.callTurns.seq,
            speaker: schema.callTurns.speaker,
            text: schema.callTurns.text,
            createdAt: schema.callTurns.createdAt,
          })
          .from(schema.callTurns)
          .where(eq(schema.callTurns.callId, callId))
          .orderBy(asc(schema.callTurns.seq))
      : Promise.resolve(null),
  ]);

  return {
    call,
    lead,
    summary: summaryRow && {
      status: summaryRow.status,
      partial: summaryRow.partial,
      need: summaryRow.need,
      urgency: summaryRow.urgency,
      keyFacts: summaryRow.keyFacts ?? [],
      nextStep: summaryRow.nextStep,
      disagreements: summaryRow.disagreements ?? [],
    },
    consultation,
    callback,
    tasks: taskRows.map(({ doneById, doneByName, ...t }) => ({
      ...t,
      doneBy: doneByName ?? doneById,
    })),
    turns,
  };
}

/**
 * Marks an open task done, recording who and when. Returns false if the task
 * doesn't exist or was already done (the first click wins).
 */
export async function markTaskDone(
  db: Db,
  taskId: string,
  staffUserId: string,
  now = new Date(),
): Promise<boolean> {
  const rows = await db
    .update(schema.tasks)
    .set({ status: "done", doneBy: staffUserId, doneAt: now })
    .where(and(eq(schema.tasks.id, taskId), eq(schema.tasks.status, "open")))
    .returning({ id: schema.tasks.id });
  return rows.length > 0;
}
