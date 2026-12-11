import { and, eq } from "drizzle-orm";
import { normalizeCallerId } from "../phone";
import type { Db } from "./index";
import * as schema from "./schema";

/**
 * A call's outcome and the tasks it implies, following SPEC.md "Outcomes and
 * tasks". Tools raise the outcome during the call (escalated, booked,
 * callback); a fallback raises it to failed; resolveOutcome() fills in
 * info only or abandoned when the call closes with none of those.
 */

/** Highest first. A call's outcome only ever moves up this list. */
export const OUTCOME_PRECEDENCE = [
  "escalated",
  "booked",
  "callback",
  "failed",
  "info_only",
  "abandoned",
] as const;

export type CallOutcome = (typeof OUTCOME_PRECEDENCE)[number];

type Tx = Pick<Db, "select" | "update" | "insert">;

const rank = (o: CallOutcome | null) => (o ? OUTCOME_PRECEDENCE.indexOf(o) : Infinity);

/** Locks the call row for the rest of the transaction and returns it. */
async function lockCall(tx: Tx, callId: string) {
  const [call] = await tx
    .select()
    .from(schema.calls)
    .where(eq(schema.calls.id, callId))
    .for("update");
  if (!call) throw new Error("call not found");
  return call;
}

/** Sets the call's outcome unless it already has an equal or higher one. */
export async function raiseOutcome(
  db: Pick<Db, "select" | "update">,
  callId: string,
  outcome: CallOutcome,
): Promise<void> {
  const [call] = await db
    .select({ outcome: schema.calls.outcome })
    .from(schema.calls)
    .where(eq(schema.calls.id, callId));
  if (!call) throw new Error("raiseOutcome: call not found");
  if (rank(outcome) < rank(call.outcome)) {
    await db.update(schema.calls).set({ outcome }).where(eq(schema.calls.id, callId));
  }
}

type TaskType = (typeof schema.taskType.enumValues)[number];

/** Creates a task of this type for the call unless one exists already. Returns whether it created one. */
async function addTaskOnce(
  tx: Tx,
  input: { callId: string; type: TaskType; urgent?: boolean; note?: string | null },
): Promise<boolean> {
  const [existing] = await tx
    .select({ id: schema.tasks.id })
    .from(schema.tasks)
    .where(and(eq(schema.tasks.callId, input.callId), eq(schema.tasks.type, input.type)))
    .limit(1);
  if (existing) return false;
  await tx.insert(schema.tasks).values({
    callId: input.callId,
    type: input.type,
    urgent: input.urgent ?? false,
    note: input.note ?? null,
  });
  return true;
}

export type CallbackWindow = (typeof schema.callbackWindow.enumValues)[number];
export type CallbackRole = (typeof schema.callbackRole.enumValues)[number];

/**
 * Records the callback the caller asked for (a repeat on the same call replaces
 * it), raises the outcome to callback, and creates one "callback" task.
 */
export async function scheduleCallback(
  db: Db,
  input: { callId: string; date: string; window: CallbackWindow; targetRole: CallbackRole },
): Promise<void> {
  await db.transaction(async (tx) => {
    await lockCall(tx, input.callId);
    const values = {
      preferredDate: input.date,
      window: input.window,
      targetRole: input.targetRole,
    };
    await tx
      .insert(schema.callbacks)
      .values({ callId: input.callId, ...values })
      .onConflictDoUpdate({ target: schema.callbacks.callId, set: values });
    await raiseOutcome(tx, input.callId, "callback");
    await addTaskOnce(tx, { callId: input.callId, type: "callback" });
  });
}

export type EscalationReason =
  | "immediate_danger"
  | "in_custody"
  | "hearing_or_deadline_within_days"
  | "existing_client"
  | "opposing_party"
  | "court_or_attorney"
  | "distressed_or_asked_for_person"
  | "not_understood";

/**
 * Flags the call for an urgent callback: outcome escalated and one urgent
 * "escalation" task, whose note carries the reason and the model's one-line
 * summary for staff. A second escalation on the same call adds nothing. With
 * no confirmed phone, the caller ID is stored as the call's phone, and the
 * callback number is returned (null when caller ID is blocked).
 */
export async function escalate(
  db: Db,
  input: { callId: string; reason: EscalationReason; summary: string },
): Promise<{ callbackNumber: string | null }> {
  return db.transaction(async (tx) => {
    const call = await lockCall(tx, input.callId);
    // In an urgent call the caller ID stands as the callback number.
    const callerId = normalizeCallerId(call.callerNumber);
    if (!call.statedPhone && callerId) {
      await tx
        .update(schema.calls)
        .set({ statedPhone: callerId })
        .where(eq(schema.calls.id, input.callId));
    }
    await raiseOutcome(tx, input.callId, "escalated");
    const summary = input.summary.trim();
    await addTaskOnce(tx, {
      callId: input.callId,
      type: "escalation",
      urgent: true,
      note: summary ? `${input.reason}: ${summary}` : input.reason,
    });
    return { callbackNumber: call.statedPhone ?? callerId };
  });
}

/**
 * A fallback ran (Caller loop step 6): raises the outcome to failed (a higher
 * outcome stands) and creates one urgent "follow-up" task.
 */
export async function recordFailure(db: Db, callId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await lockCall(tx, callId);
    await raiseOutcome(tx, callId, "failed");
    const [urgent] = await tx
      .select({ id: schema.tasks.id })
      .from(schema.tasks)
      .where(
        and(
          eq(schema.tasks.callId, callId),
          eq(schema.tasks.type, "follow_up"),
          eq(schema.tasks.urgent, true),
        ),
      )
      .limit(1);
    if (!urgent) {
      await tx.insert(schema.tasks).values({ callId, type: "follow_up", urgent: true });
    }
  });
}

/**
 * Runs when the call closes. If no tool or fallback set an outcome, applies the
 * last two rows of the table:
 * - info only: the assistant ended the call (end_call), or the caller hung up
 *   after giving a name or a matter. A "follow-up" task when the call has a
 *   callable number (the confirmed phone, else caller ID).
 * - abandoned: the caller hung up before giving a name or a matter. A
 *   "follow-up" task when caller ID is present.
 * These two rows apply only when none of the rows above them does, so a call
 * that was booked, called back, escalated or failed keeps its outcome and gets
 * no extra follow-up. Safe to run more than once. Returns the final outcome.
 */
export async function resolveOutcome(
  db: Db,
  input: { callId: string; endedByAssistant: boolean },
): Promise<CallOutcome> {
  return db.transaction(async (tx) => {
    const call = await lockCall(tx, input.callId);
    if (call.outcome) return call.outcome;

    const gaveDetails = !!(call.statedName || call.matterDescription);
    const outcome: CallOutcome = input.endedByAssistant || gaveDetails ? "info_only" : "abandoned";
    const callerId = normalizeCallerId(call.callerNumber);
    const reachable = outcome === "info_only" ? (call.statedPhone ?? callerId) : callerId;

    await tx.update(schema.calls).set({ outcome }).where(eq(schema.calls.id, input.callId));
    if (reachable) await addTaskOnce(tx, { callId: input.callId, type: "follow_up" });
    return outcome;
  });
}
