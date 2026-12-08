import { err, ok, type Result } from "../result";

export type RoiField =
  | "people"
  | "hoursPerWeek"
  | "hourlyCost"
  | "automationShare"
  | "implementationCost"
  | "monthlyRunCost";

/** `automationShare` is a percent (0-100); the engine divides by 100. */
export type RoiInputs = Record<RoiField, number>;

export const ROI_DEFAULTS: RoiInputs = {
  people: 5,
  hoursPerWeek: 6,
  hourlyCost: 45,
  automationShare: 40,
  implementationCost: 15000,
  monthlyRunCost: 300,
};

export const ROI_LIMITS: RoiInputs = {
  people: 10000,
  hoursPerWeek: 80,
  hourlyCost: 1000,
  automationShare: 100,
  implementationCost: 10_000_000,
  monthlyRunCost: 1_000_000,
};

export type RoiErrors = Partial<Record<RoiField, string>>;

export interface RoiBreakdown {
  /** Inputs as used, after clamping. */
  inputs: RoiInputs;
  clamped: RoiField[];
  annualHoursSaved: number;
  annualSavings: number;
  annualRunCost: number;
  netAnnualBenefit: number;
  paybackMonths: number | null;
  firstYearRoiPct: number | null;
}

const FIELDS = Object.keys(ROI_DEFAULTS) as RoiField[];

/** Parses a text field to a number; NaN when empty or not a plain number. */
export function parseRoiField(raw: string): number {
  const t = raw.trim();
  if (t === "") return NaN;
  return Number(t);
}

export function validateRoiInputs(inputs: RoiInputs): Result<RoiInputs, RoiErrors> {
  const errors: RoiErrors = {};
  for (const f of FIELDS) {
    const v = inputs[f];
    if (typeof v !== "number" || !Number.isFinite(v)) errors[f] = "Enter a number.";
    else if (v < 0) errors[f] = "Enter 0 or more.";
    else if (f !== "automationShare" && v > ROI_LIMITS[f]) {
      errors[f] = `Enter ${ROI_LIMITS[f].toLocaleString("en-US")} or less.`;
    }
  }
  return Object.keys(errors).length > 0 ? err(errors) : ok(inputs);
}

export function computeRoi(raw: RoiInputs): Result<RoiBreakdown, RoiErrors> {
  const valid = validateRoiInputs(raw);
  if (!valid.ok) return valid;
  const clamped: RoiField[] = [];
  const inputs: RoiInputs = { ...valid.value };
  if (inputs.automationShare > ROI_LIMITS.automationShare) {
    inputs.automationShare = ROI_LIMITS.automationShare;
    clamped.push("automationShare");
  }
  const annualHoursSaved =
    (inputs.people * inputs.hoursPerWeek * 52 * inputs.automationShare) / 100;
  const annualSavings = annualHoursSaved * inputs.hourlyCost;
  const annualRunCost = inputs.monthlyRunCost * 12;
  const netAnnualBenefit = annualSavings - annualRunCost;
  let paybackMonths: number | null = null;
  if (netAnnualBenefit > 0) {
    paybackMonths =
      inputs.implementationCost === 0 ? 0 : inputs.implementationCost / (netAnnualBenefit / 12);
  }
  const firstYearRoiPct =
    inputs.implementationCost === 0
      ? null
      : ((netAnnualBenefit - inputs.implementationCost) / inputs.implementationCost) * 100;
  return ok({
    inputs,
    clamped,
    annualHoursSaved,
    annualSavings,
    annualRunCost,
    netAnnualBenefit,
    paybackMonths,
    firstYearRoiPct,
  });
}
