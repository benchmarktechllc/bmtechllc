import {
  boolean,
  date,
  index,
  integer,
  jsonb,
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
    /** `staff_users.id` of the staff member who marked it done. */
    doneBy: text("done_by"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tasks_status_idx").on(t.status, t.urgent, t.createdAt)],
);

export const summaryStatus = pgEnum("summary_status", ["pending", "done", "failed"]);

export const summaryUrgency = pgEnum("summary_urgency", ["low", "medium", "high", "emergency"]);

/**
 * What a summary was built from. "conversation": the voice server's in-memory
 * conversation (at socket close). "stored_turns": the status-callback backstop
 * with `call_turns`. "records": the backstop on a consent-off call, from intake
 * fields and tool records only (partial).
 */
export const summarySource = pgEnum("summary_source", ["conversation", "stored_turns", "records"]);

/** A field the summary thinks is wrong. The summary never changes the field itself. */
export interface SummaryDisagreement {
  field: "outcome" | "practice_area" | "name" | "phone" | "email" | "matter_description";
  /** The value on the call, as the summary saw it. */
  stored: string | null;
  /** What the summary thinks it should be. */
  suggested: string;
  reason: string;
}

/**
 * The post-call summary, one per call. The row is claimed (status pending)
 * before the model is called, so the socket-close worker and the status
 * callback backstop can't both summarize the same call.
 */
export const callSummaries = pgTable("call_summaries", {
  id: uuid("id").primaryKey().defaultRandom(),
  callId: uuid("call_id")
    .notNull()
    .unique()
    .references(() => calls.id, { onDelete: "cascade" }),
  status: summaryStatus("status").notNull().default("pending"),
  source: summarySource("source").notNull(),
  /** Built without the conversation (intake fields and tool records only). */
  partial: boolean("partial").notNull().default(false),
  need: text("need"),
  urgency: summaryUrgency("urgency"),
  keyFacts: jsonb("key_facts").$type<string[]>(),
  nextStep: text("next_step"),
  disagreements: jsonb("disagreements").$type<SummaryDisagreement[]>(),
  /** The model that wrote it (after any server-side fallback). */
  model: text("model"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

/*
 * Staff sign-in (Better Auth, email and password). Table and column names are
 * ours; the field names match Better Auth's core schema so its Drizzle adapter
 * can map them (see `createStaffAuth`). Users come from the seed script only.
 */
export const staffUsers = pgTable("staff_users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffSessions = pgTable(
  "staff_sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => staffUsers.id, { onDelete: "cascade" }),
  },
  (t) => [index("staff_sessions_user_idx").on(t.userId)],
);

export const staffAccounts = pgTable(
  "staff_accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => staffUsers.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** Password hash (Better Auth's scrypt format). */
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("staff_accounts_user_idx").on(t.userId)],
);

export const staffVerifications = pgTable("staff_verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
