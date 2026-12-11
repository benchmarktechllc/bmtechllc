import { z } from "zod";
import { normalizePhone } from "./phone";

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const dbSchema = z.object({
  DATABASE_URL: z.string().url(),
});

const voiceSchema = dbSchema.extend({
  TWILIO_AUTH_TOKEN: z.string().min(1, "TWILIO_AUTH_TOKEN is required"),
  ANTHROPIC_API_KEY: z.string().min(1, "ANTHROPIC_API_KEY is required"),
  PUBLIC_BASE_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .url()
      .refine((u) => u.startsWith("https://"), "PUBLIC_BASE_URL must start with https://")
      .transform((u) => u.replace(/\/+$/, ""))
      .optional(),
  ),
  PORT: z.coerce.number().int().positive().default(8080),
  HOST: z.string().default("0.0.0.0"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
  /** Where follow-up tasks go when the database can't take them (JSON lines). */
  FALLBACK_TASKS_FILE: z.preprocess(
    emptyToUndefined,
    z.string().default("data/fallback-tasks.jsonl"),
  ),
  /**
   * Demo only: calls from this US number get a simulated model error on their
   * first turn (the model-failure demo call). Off unless set; remove after the demo.
   */
  FAULT_MODEL_FAILURE_FROM: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine((n) => normalizePhone(n) !== null, "FAULT_MODEL_FAILURE_FROM must be a US number")
      .optional(),
  ),
});

/** The simulator and scenario harness: a database and the Anthropic API. */
const engineSchema = dbSchema.extend({
  ANTHROPIC_API_KEY: z.string().min(1, "ANTHROPIC_API_KEY is required"),
});

/** The dashboard: a database and Better Auth. */
const webSchema = dbSchema.extend({
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  /** Where staff open the dashboard (over the SSH tunnel). */
  BETTER_AUTH_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default("http://localhost:3000"),
  ),
});

/** The staff seed script. */
const seedSchema = dbSchema.extend({
  STAFF_SEED_PASSWORD: z.string().min(12, "STAFF_SEED_PASSWORD must be at least 12 characters"),
});

export type DbEnv = z.infer<typeof dbSchema>;
export type VoiceEnv = z.infer<typeof voiceSchema>;

function parse<T extends z.ZodType>(schema: T, source: NodeJS.ProcessEnv): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    // Report variable names and problems only, never values.
    const problems = result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${problems}`);
  }
  return result.data;
}

export const loadDbEnv = (source = process.env): DbEnv => parse(dbSchema, source);
export const loadWebEnv = (source = process.env) => parse(webSchema, source);
export const loadSeedEnv = (source = process.env) => parse(seedSchema, source);
export const loadEngineEnv = (source = process.env) => parse(engineSchema, source);
export const loadVoiceEnv = (source = process.env): VoiceEnv => parse(voiceSchema, source);
