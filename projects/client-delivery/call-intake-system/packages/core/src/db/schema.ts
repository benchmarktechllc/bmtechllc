import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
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

export const taskType = pgEnum("task_type", [
  "confirm_consultation",
  "callback",
  "escalation",
  "follow_up",
]);

export const taskStatus = pgEnum("task_status", ["open", "done"]);

/**
 * Consultation availability, generated from firm.config.ts: one row per
 * consulting attorney per start time. Times are UTC.
 */
export const slots = pgTable(
  "slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** 1..consultingAttorneys. */
    attorney: smallint("attorney").notNull(),
  },
  (t) => [unique("slots_start_attorney_unique").on(t.startsAt, t.attorney)],
);

/** A booked consultation. One per slot (no double booking) and one per call. */
export const consultations = pgTable("consultations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slotId: uuid("slot_id")
    .notNull()
    .unique()
    .references(() => slots.id),
  callId: uuid("call_id")
    .notNull()
    .unique()
    .references(() => calls.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const callbackWindow = pgEnum("callback_window", ["morning", "afternoon", "anytime"]);

export const callbackRole = pgEnum("callback_role", ["attorney", "admin_staff"]);

/** A callback the caller asked for. One per call; a later request on the same call replaces it. */
export const callbacks = pgTable("callbacks", {
  id: uuid("id").primaryKey().defaultRandom(),
  callId: uuid("call_id")
    .notNull()
    .unique()
    .references(() => calls.id, { onDelete: "cascade" }),
  /** Local date in the firm's timezone, YYYY-MM-DD. */
  preferredDate: date("preferred_date", { mode: "string" }).notNull(),
  window: callbackWindow("window").notNull(),
  targetRole: callbackRole("target_role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Work for staff. Created by the voice server; marked done from the dashboard. */
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    callId: uuid("call_id")
      .notNull()
      .references(() => calls.id, { onDelete: "cascade" }),
    type: taskType("type").notNull(),
    urgent: boolean("urgent").notNull().default(false),
    status: taskStatus("status").notNull().default("open"),
    /** Short system note for staff, e.g. "caller may not have heard the confirmation". */
    note: text("note"),
    /** Staff user who marked it done (auth tables come with the dashboard). */
    doneBy: text("done_by"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tasks_status_idx").on(t.status, t.urgent, t.createdAt)],
);
