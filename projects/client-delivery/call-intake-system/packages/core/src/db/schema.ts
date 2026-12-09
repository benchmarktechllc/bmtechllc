import { boolean, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const callOutcome = pgEnum("call_outcome", [
  "booked",
  "callback",
  "escalated",
  "info_only",
  "abandoned",
  "failed",
]);

/** One row per phone call. Times are UTC. Later slices add lead, practice area and matter. */
export const calls = pgTable("calls", {
  id: uuid("id").primaryKey().defaultRandom(),
  twilioCallSid: text("twilio_call_sid").notNull().unique(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  callerNumber: text("caller_number"),
  outcome: callOutcome("outcome"),
  transcriptConsent: boolean("transcript_consent").notNull().default(true),
});
