import { count } from "drizzle-orm";
import type { Db } from "./index";
import { generateSlots } from "./booking";
import * as schema from "./schema";

export interface DemoDataCounts {
  calls: number;
  leads: number;
  tasks: number;
  consultations: number;
  callbacks: number;
  summaries: number;
  turns: number;
  slots: number;
}

/** How many rows of call data there are (what a reset would delete). */
export async function countDemoData(db: Db): Promise<DemoDataCounts> {
  const n = async (table: Parameters<ReturnType<Db["select"]>["from"]>[0]) =>
    (await db.select({ n: count() }).from(table))[0]!.n;
  return {
    calls: await n(schema.calls),
    leads: await n(schema.leads),
    tasks: await n(schema.tasks),
    consultations: await n(schema.consultations),
    callbacks: await n(schema.callbacks),
    summaries: await n(schema.callSummaries),
    turns: await n(schema.callTurns),
    slots: await n(schema.slots),
  };
}

/**
 * Clears every call and what hangs off it (turns, consultations, callbacks,
 * tasks, summaries), every lead, and every slot, in one transaction, then
 * generates fresh slots from `now`. Staff users and their sign-ins are kept.
 * All of this data is synthetic demo data. Run it only when no call is live.
 */
export async function resetDemoData(db: Db, now = new Date()): Promise<number> {
  await db.transaction(async (tx) => {
    // Consultations, callbacks, tasks, summaries and turns cascade from calls.
    await tx.delete(schema.calls);
    await tx.delete(schema.leads);
    await tx.delete(schema.slots);
  });
  return generateSlots(db, now);
}
