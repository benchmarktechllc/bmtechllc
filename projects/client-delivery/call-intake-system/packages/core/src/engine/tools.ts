import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { PRACTICE_AREAS } from "../firm.config";
import type { Db } from "../db";
import { saveIntake } from "../db/intake";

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
      email: optionalText("The caller's email address after you spelled it back and they agreed."),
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
    "Flag this call as urgent so someone from the office calls the caller back shortly. Use for the escalation situations in your instructions.",
  record_consent_objection:
    "Call immediately when the caller objects to the call being transcribed or recorded. Stops and deletes the stored transcript for this call.",
  end_call:
    "End the call. Only after you have said the closing line and the caller has nothing more.",
};

function jsonSchema(schema: z.ZodType): Anthropic.Tool.InputSchema {
  const rest = z.toJSONSchema(schema) as Record<string, unknown>;
  delete rest.$schema;
  return { required: [], ...rest, type: "object" } as Anthropic.Tool.InputSchema;
}

/** Tool definitions in a fixed order, so the request prefix is byte-identical on every call. */
export const toolDefinitions: Anthropic.Tool[] = (Object.keys(toolSchemas) as ToolName[]).map(
  (name) => ({
    name,
    description: descriptions[name],
    input_schema: jsonSchema(toolSchemas[name]),
    strict: true,
  }),
);

export interface ToolContext {
  db: Db;
  callId: string;
}

export interface ToolOutcome {
  /** JSON string returned to the model. */
  content: string;
  isError?: boolean;
  /** The engine stops after this tool result (end_call). */
  endCall?: boolean;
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
          phone_problem: "Not a 10-digit US number. Ask the caller to repeat it.",
        }),
      }),
    };
  },
  // Stub until Slice 4.
  get_available_slots: async () => ({
    content: json({ error: "Online booking is not available yet. Offer a callback instead." }),
    isError: true,
  }),
  // Stub until Slice 4.
  book_consultation: async () => ({
    content: json({ error: "Online booking is not available yet. Offer a callback instead." }),
    isError: true,
  }),
  // Stub until Slice 5: nothing is stored yet.
  schedule_callback: async () => ({ content: json({ scheduled: true }) }),
  // Stub until Slice 5: no task is created yet.
  escalate_to_human: async () => ({ content: json({ escalated: true }) }),
  // Stub until Slice 6: consent is not changed yet.
  record_consent_objection: async () => ({ content: json({ transcript_saving: "stopped" }) }),
  end_call: async () => ({ content: json({ ended: true }), endCall: true }),
};

/** Validates model input against the tool's schema. */
export function parseToolInput(name: string, input: unknown) {
  if (!(name in toolSchemas)) return { ok: false as const, error: `Unknown tool: ${name}` };
  const result = toolSchemas[name as ToolName].safeParse(input);
  if (!result.success) {
    return { ok: false as const, error: `Invalid input: ${result.error.issues[0]?.message}` };
  }
  return { ok: true as const, name: name as ToolName, input: result.data };
}
