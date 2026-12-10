import { and, asc, eq, gte, notExists, sql } from "drizzle-orm";
import { addDays, localTime, officeHoursOn, spokenSlot, zonedTimeToUtc } from "../clock";
import { firm, type FirmConfig } from "../firm.config";
import type { Db } from "./index";
import * as schema from "./schema";

/** The firm.config.ts fields slots use, widened so tests can pass other values. */
export interface SlotConfig {
  timezone: string;
  officeHours: FirmConfig["officeHours"];
  closedDates: readonly string[];
  slotMinutes: number;
  consultingAttorneys: number;
  slotDaysAhead: number;
  minNoticeMinutes: number;
}

export interface SlotRow {
  startsAt: Date;
  endsAt: Date;
  attorney: number;
}

/**
 * The slot rows config implies for `slotDaysAhead` local days starting with
 * the local date of `now`: every `slotMinutes` from opening until the last
 * slot that ends by closing, one row per attorney. Closed dates and days
 * without office hours get none.
 */
export function slotsFor(now: Date, config: SlotConfig = firm): SlotRow[] {
  const rows: SlotRow[] = [];
  const today = localTime(now, config).date;
  for (let day = 0; day < config.slotDaysAhead; day++) {
    const date = addDays(today, day);
    const hours = officeHoursOn(date, config);
    if (!hours) continue;
    for (let m = hours.open; m + config.slotMinutes <= hours.close; m += config.slotMinutes) {
      const startsAt = zonedTimeToUtc(date, m, config.timezone);
      const endsAt = new Date(startsAt.getTime() + config.slotMinutes * 60_000);
      for (let attorney = 1; attorney <= config.consultingAttorneys; attorney++) {
        rows.push({ startsAt, endsAt, attorney });
      }
    }
  }
  return rows;
}

/** Inserts missing slot rows. Safe to run any number of times (startup and daily). */
export async function generateSlots(
  db: Db,
  now = new Date(),
  config: SlotConfig = firm,
): Promise<number> {
  const rows = slotsFor(now, config);
  if (rows.length === 0) return 0;
  const inserted = await db
    .insert(schema.slots)
    .values(rows)
    .onConflictDoNothing({ target: [schema.slots.startsAt, schema.slots.attorney] })
    .returning({ id: schema.slots.id });
  return inserted.length;
}

export interface OpenTime {
  /** ISO UTC start; the value book_consultation takes back. */
  start: string;
  /** In the firm's timezone, ready to say. */
  spoken: string;
}

const free = (db: Pick<Db, "select">) =>
  notExists(
    db
      .select({ one: sql`1` })
      .from(schema.consultations)
      .where(eq(schema.consultations.slotId, schema.slots.id)),
  );

/**
 * The next distinct start times with at least one free attorney, from the
 * later of `now` plus the minimum notice and the start of `onOrAfter` (a local
 * YYYY-MM-DD date in the firm's timezone).
 */
export async function openTimes(
  db: Db,
  input: { now: Date; onOrAfter?: string; limit?: number },
  config: SlotConfig = firm,
): Promise<OpenTime[]> {
  let from = new Date(input.now.getTime() + config.minNoticeMinutes * 60_000);
  if (input.onOrAfter) {
    const dayStart = zonedTimeToUtc(input.onOrAfter, 0, config.timezone);
    if (dayStart > from) from = dayStart;
  }
  const rows = await db
    .selectDistinct({ startsAt: schema.slots.startsAt })
    .from(schema.slots)
    .where(and(gte(schema.slots.startsAt, from), free(db)))
    .orderBy(asc(schema.slots.startsAt))
    .limit(input.limit ?? 3);
  return rows.map((r) => ({
    start: r.startsAt.toISOString(),
    spoken: spokenSlot(r.startsAt, config),
  }));
}

/** Highest first. A call's outcome only ever moves up this list (SPEC.md "Outcomes and tasks"). */
export const OUTCOME_PRECEDENCE = [
  "escalated",
  "booked",
  "callback",
  "failed",
  "info_only",
  "abandoned",
] as const;

export type CallOutcome = (typeof OUTCOME_PRECEDENCE)[number];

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
  const rank = (o: CallOutcome | null) => (o ? OUTCOME_PRECEDENCE.indexOf(o) : Infinity);
  if (rank(outcome) < rank(call.outcome)) {
    await db.update(schema.calls).set({ outcome }).where(eq(schema.calls.id, callId));
  }
}

export type BookingResult =
  | { status: "booked"; start: string; spoken: string; consultationId: string }
  | { status: "already_booked"; start: string; spoken: string }
  | { status: "taken"; options: OpenTime[] }
  | { status: "not_offered"; options: OpenTime[] };

const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === UNIQUE_VIOLATION) return true;
  }
  return false;
}

/**
 * Books the consultation at `start` for this call. In one transaction it takes
 * any free attorney's slot at that time (the unique slot_id constraint makes a
 * double booking impossible), sets the outcome to booked, and creates the
 * "confirm consultation" task. When the time is gone it returns the next options.
 */
export async function bookConsultation(
  db: Db,
  input: { callId: string; start: Date; now: Date },
  config: SlotConfig = firm,
): Promise<BookingResult> {
  // Never offer back the time just asked for: when it was taken, a booking
  // that skipped our locked row may not have committed yet, so a fresh read
  // could still show it as free.
  const asked = Number.isNaN(input.start.getTime()) ? null : input.start.toISOString();
  const options = async () =>
    (await openTimes(db, { now: input.now, limit: 4 }, config))
      .filter((t) => t.start !== asked)
      .slice(0, 3);
  if (Number.isNaN(input.start.getTime()))
    return { status: "not_offered", options: await options() };

  try {
    const result = await db.transaction(async (tx) => {
      // One booking per call: lock the call row so two tool calls can't both book.
      await tx
        .select({ id: schema.calls.id })
        .from(schema.calls)
        .where(eq(schema.calls.id, input.callId))
        .for("update");
      const [existing] = await tx
        .select({ startsAt: schema.slots.startsAt })
        .from(schema.consultations)
        .innerJoin(schema.slots, eq(schema.slots.id, schema.consultations.slotId))
        .where(eq(schema.consultations.callId, input.callId));
      if (existing) {
        return {
          status: "already_booked" as const,
          start: existing.startsAt.toISOString(),
          spoken: spokenSlot(existing.startsAt, config),
        };
      }

      const atTime = await tx
        .select({ id: schema.slots.id })
        .from(schema.slots)
        .where(eq(schema.slots.startsAt, input.start))
        .limit(1);
      const earliest = new Date(input.now.getTime() + config.minNoticeMinutes * 60_000);
      if (atTime.length === 0 || input.start < earliest) return null;

      // Lock one free row at that time; rows another booking holds are skipped.
      const [slot] = await tx
        .select({ id: schema.slots.id })
        .from(schema.slots)
        .where(and(eq(schema.slots.startsAt, input.start), free(tx)))
        .orderBy(asc(schema.slots.attorney))
        .limit(1)
        .for("update", { skipLocked: true });
      if (!slot) return { status: "taken" as const };

      const [consultation] = await tx
        .insert(schema.consultations)
        .values({ slotId: slot.id, callId: input.callId })
        .returning({ id: schema.consultations.id });
      await raiseOutcome(tx, input.callId, "booked");
      await tx.insert(schema.tasks).values({ callId: input.callId, type: "confirm_consultation" });
      return {
        status: "booked" as const,
        start: input.start.toISOString(),
        spoken: spokenSlot(input.start, config),
        consultationId: consultation!.id,
      };
    });
    if (result === null) return { status: "not_offered", options: await options() };
    if (result.status === "taken") return { status: "taken", options: await options() };
    return result;
  } catch (err) {
    // A concurrent booking won the same row after our check.
    if (isUniqueViolation(err)) return { status: "taken", options: await options() };
    throw err;
  }
}

export const UNHEARD_CONFIRMATION_NOTE = "caller may not have heard the confirmation";

/** Marks the call's "confirm consultation" task when the booking confirmation wasn't fully heard. */
export async function noteUnheardConfirmation(db: Db, callId: string): Promise<void> {
  await db
    .update(schema.tasks)
    .set({ note: UNHEARD_CONFIRMATION_NOTE })
    .where(and(eq(schema.tasks.callId, callId), eq(schema.tasks.type, "confirm_consultation")));
}
