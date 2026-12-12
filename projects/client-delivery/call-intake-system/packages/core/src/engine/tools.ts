import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { addDays, localTime, officeHoursOn, spokenDate } from "../clock";
import { firm, PRACTICE_AREAS } from "../firm.config";
import type { Db } from "../db";
import { bookConsultation, openTimes, type OpenTime } from "../db/booking";
import { recordConsentObjection, saveIntake } from "../db/intake";
import { escalate, scheduleCallback } from "../db/outcomes";

/**
 * The full tool list, declared from the first slice so the cached prefix never
 * changes. Handlers not built yet are stubs (marked below); later slices replace
 * the handler, never the name or schema without a DECISIONS.md entry.
 */
const optionalText = (description: string) => z.string().describe(description).optional();

export const toolSchemas = {
  save_intake: z
    .object({
      name: optionalText("The caller's full name as they gave it."),
      phone: optionalText(
        "A callback number the caller has confirmed aloud, or given when caller ID is blocked. Digits only are fine.",
      ),
      email: optionalText(
        "The caller's email address. Pass it only after you spelled it back letter by letter and the caller said yes to that spell-back.",
      ),
      practice_area: z
        .enum(PRACTICE_AREAS)
        .describe("The area of law this call is about. Use other when unsure.")
        .optional(),
      matter_description: optionalText(
        "One or two neutral sentences on what the caller needs help with, in their own terms.",
      ),
    })
    .strict(),
  get_available_slots: z
    .object({
      on_or_after: optionalText(
        "Earliest local date the caller can do, YYYY-MM-DD. Leave out for the next open times.",
      ),
    })
    .strict(),
  book_consultation: z
    .object({
      start: z
        .string()
        .describe(
          "The exact start value of the time the caller accepted, as returned by get_available_slots.",
        ),
    })
    .strict(),
  schedule_callback: z
    .object({
      date: z.string().describe("Local date the caller prefers, YYYY-MM-DD."),
      window: z
        .enum(["morning", "afternoon", "anytime"])
        .describe("Preferred time of day within office hours."),
      target_role: z
        .enum(["attorney", "admin_staff"])
        .describe("Who should call back: an attorney or the firm's admin staff."),
    })
    .strict(),
  escalate_to_human: z
    .object({
      reason: z.enum([
        "immediate_danger",
        "in_custody",
        "hearing_or_deadline_within_days",
        "existing_client",
        "opposing_party",
        "court_or_attorney",
        "distressed_or_asked_for_person",
        "not_understood",
      ]),
      summary: z
        .string()
        .describe("One short sentence for staff on why this is urgent. No legal analysis."),
    })
    .strict(),
  record_consent_objection: z.object({}).strict(),
  end_call: z.object({}).strict(),
} as const;

export type ToolName = keyof typeof toolSchemas;

const descriptions: Record<ToolName, string> = {
  save_intake:
    "Save intake details on this call as soon as the caller gives or confirms them. Call it again whenever you learn or correct a detail, passing only the fields you have. Returns which fields are still missing.",
  get_available_slots:
    "Get the next open consultation times in the firm's timezone. Offer two or three of them to the caller.",
  book_consultation:
    "Book a consultation at a time the caller has clearly accepted. Never call this before the caller says yes to one specific time.",
  schedule_callback:
    "Schedule a callback from the firm at the caller's preferred day and time window.",
  escalate_to_human:
    "Flag this call as urgent so someone from the office calls the caller back shortly. Use for the escalation situations in your instructions. Not for a caller who simply wants to talk to someone, a lawyer or an attorney: that is normal intake and a callback or consultation. Use distressed_or_asked_for_person only when the caller is very distressed or insists on a live person right now and refuses to continue.",
  record_consent_objection:
    "Call immediately when the caller objects to the call being transcribed or recorded. Stops and deletes the stored transcript for this call.",
  end_call:
    "End the call. Only after you have said the closing line and the caller has nothing more.",
};

function jsonSchema(schema: z.ZodType): Anthropic.Beta.BetaTool.InputSchema {
  const rest = z.toJSONSchema(schema) as Record<string, unknown>;
  delete rest.$schema;
  return { required: [], ...rest, type: "object" } as Anthropic.Beta.BetaTool.InputSchema;
}

/** Tool definitions in a fixed order, so the request prefix is byte-identical on every call. */
export const toolDefinitions: Anthropic.Beta.BetaTool[] = (
  Object.keys(toolSchemas) as ToolName[]
).map((name) => ({
  name,
  description: descriptions[name],
  input_schema: jsonSchema(toolSchemas[name]),
  strict: true,
}));

export interface ToolContext {
  db: Db;
  callId: string;
  /** The call's clock (fixed in scenarios). */
  now: () => Date;
}

export interface ToolOutcome {
  /** JSON string returned to the model. */
  content: string;
  isError?: boolean;
  /** The engine stops after this tool result (end_call). */
  endCall?: boolean;
  /** A consultation was booked; the reply after this result is the confirmation. */
  booked?: boolean;
  /** The caller objected to transcription: no more turns are written for this call. */
  transcriptOff?: boolean;
}

type Handler<N extends ToolName> = (
  input: z.infer<(typeof toolSchemas)[N]>,
  ctx: ToolContext,
) => Promise<ToolOutcome>;

export type ToolHandlers = { [N in ToolName]: Handler<N> };

const json = (v: unknown) => JSON.stringify(v);

export const defaultHandlers: ToolHandlers = {
  save_intake: async (input, ctx) => {
    const result = await saveIntake(ctx.db, ctx.callId, {
      name: input.name,
      phone: input.phone,
      email: input.email,
      practiceArea: input.practice_area,
      matterDescription: input.matter_description,
    });
    return {
      content: json({
        saved: true,
        still_missing: result.missing,
        ...(result.invalidPhone && {
          phone_problem:
            "Not a valid 10-digit US number, and not the caller ID. Ask the caller to repeat it, or for a US number.",
        }),
      }),
    };
  },
  get_available_slots: async (input, ctx) => {
    const day = input.on_or_after?.trim();
    if (day && !isLocalDate(day)) {
      return {
        content: json({ error: "on_or_after must be a date as YYYY-MM-DD." }),
        isError: true,
      };
    }
    const times = await openTimes(ctx.db, { now: ctx.now(), onOrAfter: day });
    if (times.length === 0) {
      return {
        content: json({
          times: [],
          note: "No open consultation times in the next two weeks. Offer a callback instead.",
        }),
      };
    }
    return { content: json({ times: speakable(times) }) };
  },
  book_consultation: async (input, ctx) => {
    const result = await bookConsultation(ctx.db, {
      callId: ctx.callId,
      start: new Date(input.start),
      now: ctx.now(),
    });
    switch (result.status) {
      case "booked":
        return {
          content: json({
            booked: true,
            time: result.spoken,
            next: "Confirm the day and time aloud.",
          }),
          booked: true,
        };
      case "already_booked":
        return {
          content: json({
            booked: false,
            already_booked: result.spoken,
            note: "This call already has a consultation booked. Changing it isn't available; the office will confirm it with the caller.",
          }),
          isError: true,
        };
      case "taken":
        return {
          content: json({
            booked: false,
            error: "That time was just taken.",
            other_times: speakable(result.options),
          }),
          isError: true,
        };
      case "not_offered":
        return {
          content: json({
            booked: false,
            error: "That is not an open time. Use a start value returned by get_available_slots.",
            other_times: speakable(result.options),
          }),
          isError: true,
        };
    }
  },
  schedule_callback: async (input, ctx) => {
    const date = input.date.trim();
    if (!isLocalDate(date)) {
      return { content: json({ error: "date must be a date as YYYY-MM-DD." }), isError: true };
    }
    const problem = callbackDayProblem(date, ctx.now());
    if (problem) {
      return {
        content: json({
          scheduled: false,
          error: problem.error,
          ...(problem.nextOpenDay && {
            next_open_day: problem.nextOpenDay,
            say_next_open_day: spokenDate(problem.nextOpenDay),
          }),
          note: "Ask the caller for another day.",
        }),
        isError: true,
      };
    }
    await scheduleCallback(ctx.db, {
      callId: ctx.callId,
      date,
      window: input.window,
      targetRole: input.target_role,
    });
    return {
      content: json({
        scheduled: true,
        day: spokenDate(date),
        window: input.window,
        who: input.target_role === "attorney" ? "an attorney" : "the office staff",
        next: "Confirm the day, the time of day and who will call, aloud.",
      }),
    };
  },
  escalate_to_human: async (input, ctx) => {
    const { callbackNumber } = await escalate(ctx.db, {
      callId: ctx.callId,
      reason: input.reason,
      summary: input.summary,
    });
    return {
      content: json({
        escalated: true,
        ...(input.reason === "immediate_danger" && {
          first:
            "If you have not said it yet, tell the caller to hang up and call nine one one now.",
        }),
        ...(callbackNumber
          ? {
              callback_number: "caller ID",
              next: "The callback number is the caller ID. Do not ask for a number or whether it is the best one. Tell the caller someone from the office will call them back shortly. If you don't have their name yet, ask for it briefly.",
            }
          : {
              next: "Tell the caller someone from the office will call them back shortly. Caller ID is blocked, so ask once for a callback number and their name, briefly.",
            }),
      }),
    };
  },
  record_consent_objection: async (_input, ctx) => {
    await recordConsentObjection(ctx.db, ctx.callId);
    return {
      content: json({
        transcript_saving: "stopped",
        stored_transcript: "deleted",
        next: `Say: "${firm.consentObjectionReply}" Say the transcript is not saved, never that it is "not processed". Then carry on with the call.`,
      }),
      transcriptOff: true,
    };
  },
  end_call: async () => ({ content: json({ ended: true }), endCall: true }),
};

/** How far ahead a callback may be scheduled, in local days. */
const CALLBACK_DAYS_AHEAD = 30;

/**
 * Why a callback can't be on this local date, or null when it can: the date
 * has passed, is too far ahead, or the office is closed that day (or has
 * already closed today). Offers the first open day on or after the asked-for
 * date, when there is one within the limit.
 */
export function callbackDayProblem(
  date: string,
  now: Date,
  config = firm,
): { error: string; nextOpenDay: string | null } | null {
  const t = localTime(now, config);
  const closesToday = officeHoursOn(t.date, config)?.close;
  const openOn = (d: string) =>
    officeHoursOn(d, config) !== null && (d !== t.date || t.minutes < closesToday!);
  // The first open day on or after the asked-for date (or today, if that has passed).
  const nextOpenDay = () => {
    const from = date > t.date ? date : t.date;
    for (let i = 0; i <= 14; i++) {
      const d = addDays(from, i);
      if (d > addDays(t.date, CALLBACK_DAYS_AHEAD)) break;
      if (openOn(d)) return d;
    }
    return null;
  };
  if (date < t.date) return { error: "That date has already passed.", nextOpenDay: nextOpenDay() };
  if (date > addDays(t.date, CALLBACK_DAYS_AHEAD)) {
    return {
      error: `That is more than ${CALLBACK_DAYS_AHEAD} days away.`,
      nextOpenDay: nextOpenDay(),
    };
  }
  if (!openOn(date)) {
    return {
      error:
        date === t.date && officeHoursOn(date, config)
          ? "The office has closed for today."
          : "The office is closed that day.",
      nextOpenDay: nextOpenDay(),
    };
  }
  return null;
}

const isLocalDate = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** Times for the model: `start` to pass back, `say` to read out. */
const speakable = (times: OpenTime[]) => times.map((t) => ({ start: t.start, say: t.spoken }));

/** Validates model input against the tool's schema. */
export function parseToolInput(name: string, input: unknown) {
  if (!(name in toolSchemas)) return { ok: false as const, error: `Unknown tool: ${name}` };
  const result = toolSchemas[name as ToolName].safeParse(input);
  if (!result.success) {
    return { ok: false as const, error: `Invalid input: ${result.error.issues[0]?.message}` };
  }
  return { ok: true as const, name: name as ToolName, input: result.data };
}
