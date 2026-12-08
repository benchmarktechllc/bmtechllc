import { ROI_DEFAULTS, type RoiInputs } from "../roi";
import { err, ok, type Result } from "../result";
import type { Slot } from "../scheduler";

export const TEAM_SIZES = ["1-10", "11-50", "51-200", "200+"] as const;
export type TeamSize = (typeof TEAM_SIZES)[number];

export const GOALS = [
  "Save time on repetitive work",
  "Reduce errors and rework",
  "Respond to customers faster",
  "Get better visibility of operations",
] as const;
export type Goal = (typeof GOALS)[number];

export interface IntakeAnswers {
  industryId: string | null;
  functionId: string | null;
  teamSize: TeamSize | null;
  goal: Goal | null;
}

export type AssessmentAnswers = Record<string, number>;

export interface ChosenSlot {
  slotId: string;
  referenceCode: string;
}

export const FLOW_STEPS = [
  "roi",
  "intake",
  "assessment",
  "result",
  "schedule",
  "confirmed",
] as const;
export type FlowStep = (typeof FLOW_STEPS)[number];

export const INTAKE_DEFAULTS: IntakeAnswers = {
  industryId: null,
  functionId: null,
  teamSize: null,
  goal: null,
};

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

export function isRoiInputs(x: unknown): x is RoiInputs {
  if (!isRecord(x)) return false;
  return (Object.keys(ROI_DEFAULTS) as (keyof RoiInputs)[]).every(
    (k) => typeof x[k] === "number" && Number.isFinite(x[k]),
  );
}

export function isIntakeAnswers(
  x: unknown,
  industryIds: readonly string[],
  functionIds: readonly string[],
): x is IntakeAnswers {
  if (!isRecord(x)) return false;
  const { industryId, functionId, teamSize, goal } = x;
  return (
    (industryId === null || (typeof industryId === "string" && industryIds.includes(industryId))) &&
    (functionId === null || (typeof functionId === "string" && functionIds.includes(functionId))) &&
    (teamSize === null || (TEAM_SIZES as readonly unknown[]).includes(teamSize)) &&
    (goal === null || (GOALS as readonly unknown[]).includes(goal))
  );
}

export function isAssessmentAnswers(
  x: unknown,
  questionIds: readonly string[],
): x is AssessmentAnswers {
  if (!isRecord(x)) return false;
  return Object.entries(x).every(
    ([k, v]) =>
      questionIds.includes(k) && typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 3,
  );
}

export function isChosenSlot(x: unknown): x is ChosenSlot | null {
  if (x === null) return true;
  return isRecord(x) && typeof x.slotId === "string" && typeof x.referenceCode === "string";
}

export function isFlowStep(x: unknown): x is FlowStep {
  return typeof x === "string" && (FLOW_STEPS as readonly string[]).includes(x);
}

export type IntakeField = keyof IntakeAnswers;
const INTAKE_ORDER: IntakeField[] = ["industryId", "functionId", "teamSize", "goal"];

export function validateIntake(
  a: IntakeAnswers,
): Result<IntakeAnswers, { missing: IntakeField[] }> {
  const missing = INTAKE_ORDER.filter((k) => a[k] === null);
  return missing.length > 0 ? err({ missing }) : ok(a);
}

/** The stored choice if its slot is still generated and available, else null. */
export function restoreSlot(slots: readonly Slot[], chosen: ChosenSlot | null): ChosenSlot | null {
  if (!chosen) return null;
  const s = slots.find((x) => x.id === chosen.slotId);
  return s && s.available ? chosen : null;
}

export interface FlowProgress {
  intakeComplete: boolean;
  assessmentComplete: boolean;
  /** The stored slot is still generated and available (see `restoreSlot`). */
  slotValid: boolean;
}

/**
 * The step to show: the stored step, or the earliest step whose required data is missing.
 * Guards against inconsistent stored state (for example one cleared or corrupt store).
 */
export function resolveStep(stored: FlowStep, p: FlowProgress): FlowStep {
  const at = FLOW_STEPS.indexOf(stored);
  if (at >= FLOW_STEPS.indexOf("assessment") && !p.intakeComplete) return "intake";
  if (at >= FLOW_STEPS.indexOf("result") && !p.assessmentComplete) return "assessment";
  if (stored === "confirmed" && !p.slotValid) return "schedule";
  return stored;
}
