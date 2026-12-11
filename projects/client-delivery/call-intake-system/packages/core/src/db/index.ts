import { count, eq, isNull, and } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export { schema };

export type Db = ReturnType<typeof createDb>["db"];

export function createDb(databaseUrl: string) {
  const sql = postgres(databaseUrl, { max: 5, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  return { db, close: () => sql.end({ timeout: 5 }) };
}

/** Creates the call row on `setup`. Safe to repeat for the same call SID. */
export async function recordCallStart(
  db: Db,
  input: { callSid: string; callerNumber: string | null },
): Promise<void> {
  await db
    .insert(schema.calls)
    .values({ twilioCallSid: input.callSid, callerNumber: input.callerNumber })
    .onConflictDoNothing({ target: schema.calls.twilioCallSid });
}

/** Creates the call row (or finds it, on a repeated setup) and returns its id. */
export async function startCall(
  db: Db,
  input: { callSid: string; callerNumber: string | null },
): Promise<string> {
  await recordCallStart(db, input);
  const [row] = await db
    .select({ id: schema.calls.id })
    .from(schema.calls)
    .where(eq(schema.calls.twilioCallSid, input.callSid));
  if (!row) throw new Error("startCall: call row missing after insert");
  return row.id;
}

/** Sets the end time once; later calls for the same SID change nothing. */
export async function recordCallEnd(db: Db, callSid: string, endedAt = new Date()): Promise<void> {
  await db
    .update(schema.calls)
    .set({ endedAt })
    .where(and(eq(schema.calls.twilioCallSid, callSid), isNull(schema.calls.endedAt)));
}

export async function countCalls(db: Db): Promise<number> {
  const [row] = await db.select({ n: count() }).from(schema.calls);
  return row?.n ?? 0;
}

export { appendTurn, getCallBySid, recordConsentObjection, saveIntake } from "./intake";
export type { IntakeField, IntakeInput, IntakeResult } from "./intake";
export {
  bookConsultation,
  generateSlots,
  noteUnheardConfirmation,
  openTimes,
  slotsFor,
  UNHEARD_CONFIRMATION_NOTE,
} from "./booking";
export type { BookingResult, OpenTime, SlotRow } from "./booking";
export {
  escalate,
  OUTCOME_PRECEDENCE,
  raiseOutcome,
  recordFailure,
  resolveOutcome,
  scheduleCallback,
} from "./outcomes";
export type { CallbackRole, CallbackWindow, CallOutcome, EscalationReason } from "./outcomes";
export {
  claimSummary,
  completeSummary,
  failSummary,
  getSummary,
  loadCallRecord,
} from "./summaries";
export type { CallRecord, SummaryContent, SummarySource, SummaryUrgency } from "./summaries";
export { callbackDue, getCallDetail, listCalls, listOpenTasks, markTaskDone } from "./dashboard";
export type { CallDetail, CallListItem, QueueItem, TaskType, Urgency } from "./dashboard";
export {
  addStaff,
  DEMO_STAFF,
  listStaff,
  MIN_PASSWORD_LENGTH,
  removeStaff,
  seedStaff,
  StaffExistsError,
} from "./staff";
export type { StaffListItem, StaffSeed } from "./staff";
export { countDemoData, resetDemoData } from "./reset";
export type { DemoDataCounts } from "./reset";
