import { asc, eq } from "drizzle-orm";
import type { Db } from "./index";
import * as schema from "./schema";
import type { SummaryDisagreement } from "./schema";

export type SummarySource = (typeof schema.summarySource.enumValues)[number];
export type SummaryUrgency = (typeof schema.summaryUrgency.enumValues)[number];

/** Everything stored about a call that a summary may read. */
export interface CallRecord {
  call: typeof schema.calls.$inferSelect;
  lead: typeof schema.leads.$inferSelect | null;
  /** Start of the booked consultation, if any. */
  consultationAt: Date | null;
  callback: typeof schema.callbacks.$inferSelect | null;
  tasks: { type: string; urgent: boolean; note: string | null }[];
  /** Stored transcript turns, in order (none once consent is off). */
  turns: { speaker: "caller" | "assistant"; text: string }[];
}

export async function loadCallRecord(db: Db, callId: string): Promise<CallRecord | null> {
  const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
  if (!call) return null;
  const [lead] = call.leadId
    ? await db.select().from(schema.leads).where(eq(schema.leads.id, call.leadId))
    : [];
  const [consultation] = await db
    .select({ startsAt: schema.slots.startsAt })
    .from(schema.consultations)
    .innerJoin(schema.slots, eq(schema.slots.id, schema.consultations.slotId))
    .where(eq(schema.consultations.callId, callId));
  const [callback] = await db
    .select()
    .from(schema.callbacks)
    .where(eq(schema.callbacks.callId, callId));
  const tasks = await db
    .select({ type: schema.tasks.type, urgent: schema.tasks.urgent, note: schema.tasks.note })
    .from(schema.tasks)
    .where(eq(schema.tasks.callId, callId))
    .orderBy(asc(schema.tasks.createdAt));
  const turns = call.transcriptConsent
    ? await db
        .select({ speaker: schema.callTurns.speaker, text: schema.callTurns.text })
        .from(schema.callTurns)
        .where(eq(schema.callTurns.callId, callId))
        .orderBy(asc(schema.callTurns.seq))
    : [];
  return {
    call,
    lead: lead ?? null,
    consultationAt: consultation?.startsAt ?? null,
    callback: callback ?? null,
    tasks,
    turns,
  };
}

/**
 * Claims the call's one summary row before any model call. Returns false when
 * another worker (socket close or the status callback) already claimed it.
 */
export async function claimSummary(
  db: Db,
  input: { callId: string; source: SummarySource; partial: boolean },
): Promise<boolean> {
  const rows = await db
    .insert(schema.callSummaries)
    .values({ callId: input.callId, source: input.source, partial: input.partial })
    .onConflictDoNothing({ target: schema.callSummaries.callId })
    .returning({ id: schema.callSummaries.id });
  return rows.length === 1;
}

export interface SummaryContent {
  need: string;
  urgency: SummaryUrgency;
  keyFacts: string[];
  nextStep: string;
  disagreements: SummaryDisagreement[];
  model: string;
}

export async function completeSummary(
  db: Db,
  callId: string,
  content: SummaryContent,
): Promise<void> {
  await db
    .update(schema.callSummaries)
    .set({ status: "done", ...content, completedAt: new Date() })
    .where(eq(schema.callSummaries.callId, callId));
}

/** The model call failed; the row stays so the call isn't summarized twice. */
export async function failSummary(db: Db, callId: string): Promise<void> {
  await db
    .update(schema.callSummaries)
    .set({ status: "failed", completedAt: new Date() })
    .where(eq(schema.callSummaries.callId, callId));
}

export async function getSummary(db: Db, callId: string) {
  const [row] = await db
    .select()
    .from(schema.callSummaries)
    .where(eq(schema.callSummaries.callId, callId));
  return row ?? null;
}
