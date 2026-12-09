import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { PRACTICE_AREAS } from "../firm.config";

export const callOutcome = pgEnum("call_outcome", [
  "booked",
  "callback",
  "escalated",
  "info_only",
  "abandoned",
  "failed",
]);

export const practiceArea = pgEnum("practice_area", PRACTICE_AREAS);

export const leadStatus = pgEnum("lead_status", ["new", "contacted", "closed"]);

export const turnSpeaker = pgEnum("turn_speaker", ["caller", "assistant"]);

/**
 * The person. Matched by confirmed phone and name (case-insensitive), see SPEC.md
 * "Repeat callers". A later call never overwrites these fields.
 */
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    /** E.164. */
    phone: text("phone").notNull(),
    email: text("email"),
    status: leadStatus("status").notNull().default("new"),
    /** The call that created the lead. Only that call may fill in or correct its fields. */
    firstCallId: uuid("first_call_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("leads_phone_idx").on(t.phone)],
);

/** One row per phone call. Times are UTC. */
export const calls = pgTable("calls", {
  id: uuid("id").primaryKey().defaultRandom(),
  twilioCallSid: text("twilio_call_sid").notNull().unique(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  callerNumber: text("caller_number"),
  outcome: callOutcome("outcome"),
  transcriptConsent: boolean("transcript_consent").notNull().default(true),
  leadId: uuid("lead_id").references(() => leads.id),
  practiceArea: practiceArea("practice_area"),
  matterDescription: text("matter_description"),
  /** What the caller gave on this call. Kept even when it differs from the linked lead. */
  statedName: text("stated_name"),
  /** E.164, as confirmed aloud on this call. */
  statedPhone: text("stated_phone"),
  statedEmail: text("stated_email"),
});

/** What was said, in order. None kept for a call once transcript consent is off. */
export const callTurns = pgTable(
  "call_turns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    speaker: turnSpeaker("speaker").notNull(),
    /** Text as actually heard. */
    text: text("text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("call_turns_call_seq_unique").on(t.callId, t.seq)],
);
