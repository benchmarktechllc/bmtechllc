// ROI engine: hours only. No currency, rate, build cost or payback.
// Pure functions. Nothing is stored or sent.

export type Bound = { min: number; max: number; step: number };
export const bounds = {
  people: { min: 1, max: 50, step: 1 },
  hoursPerWeek: { min: 0.5, max: 40, step: 0.5 },
  automationShare: { min: 0, max: 100, step: 1 },
} satisfies Record<string, Bound>;

export const workingWeeks = 46;
export const cautiousFactor = 0.6;

export type RoiInputs = { people: number; hoursPerWeek: number; automationShare: number };
export type Range = { low: number; high: number };
export type Verdict = "unlikely" | "borderline" | "strong";

export const defaultRoiInputs: RoiInputs = { people: 4, hoursPerWeek: 10, automationShare: 50 };

export const verdictLabels: Record<Verdict, string> = {
  strong: "This could be worth fixing",
  borderline: "Take a closer look",
  unlikely: "Probably not worth automating yet",
};

export type RoiResult = {
  inputs: RoiInputs;
  annualHours: number;
  recoveredHours: Range;
  weeklyHoursBack: Range;
  verdict: Verdict;
};

export function clamp(value: number, bound: Bound): number {
  if (!Number.isFinite(value)) return bound.min;
  return Math.min(bound.max, Math.max(bound.min, value));
}

export function verdictFor(weeklyHoursBackLow: number): Verdict {
  if (weeklyHoursBackLow < 2) return "unlikely";
  if (weeklyHoursBackLow < 6) return "borderline";
  return "strong";
}

export function computeRoi(raw: RoiInputs): RoiResult {
  const people = clamp(raw.people, bounds.people);
  const hoursPerWeek = clamp(raw.hoursPerWeek, bounds.hoursPerWeek);
  const automationShare = clamp(raw.automationShare, bounds.automationShare);
  const share = automationShare / 100;

  const annualHours = people * hoursPerWeek * workingWeeks;
  const recoveredHours: Range = { low: annualHours * share * cautiousFactor, high: annualHours * share };
  const weeklyHoursBack: Range = { low: recoveredHours.low / workingWeeks, high: recoveredHours.high / workingWeeks };

  return {
    inputs: { people, hoursPerWeek, automationShare },
    annualHours,
    recoveredHours,
    weeklyHoursBack,
    verdict: verdictFor(weeklyHoursBack.low),
  };
}

/* ---------- Formatting ---------- */

/** Whole number with thousands separators: 1,840. */
export function formatWhole(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Math.round(value));
}
/** At most one decimal, and only when below 10: 3.6, 6, 12. */
export function formatFine(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}
export const formatHourRange = (r: Range) => `${formatWhole(r.low)} to ${formatWhole(r.high)}`;
export const formatWeeklyRange = (r: Range) => `${formatFine(r.low)} to ${formatFine(r.high)}`;

export type HoursBand = "<250" | "250–1,000" | "1,000–2,500" | ">2,500";
/** Banded on the whole-number annual hours as displayed. */
export function annualHoursBand(annualHours: number): HoursBand {
  const h = Math.round(annualHours);
  if (h < 250) return "<250";
  if (h <= 1000) return "250–1,000";
  if (h <= 2500) return "1,000–2,500";
  return ">2,500";
}

export interface RoiDisplay {
  annualHours: string;
  recoveredHours: string;
  weeklyHours: string;
  verdict: string;
}

export function formatRoi(r: RoiResult): RoiDisplay {
  return {
    annualHours: formatWhole(r.annualHours),
    recoveredHours: formatHourRange(r.recoveredHours),
    weeklyHours: formatWeeklyRange(r.weeklyHoursBack),
    verdict: verdictLabels[r.verdict],
  };
}

/** Plain-text summary with all inputs and the hours outputs, for "Copy summary". */
export function roiSummary(r: RoiResult): string {
  const d = formatRoi(r);
  return [
    "Workflow time check",
    `People: ${formatFine(r.inputs.people)}`,
    `Hours per week, each: ${formatFine(r.inputs.hoursPerWeek)}`,
    `Share you could automate: ${formatWhole(r.inputs.automationShare)}%`,
    `Hours a year on this process: ${d.annualHours}`,
    `Hours back a year: ${d.recoveredHours}`,
    `Hours back a week: ${d.weeklyHours}`,
    `Our read: ${d.verdict}`,
    "A planning estimate from your own inputs, not a BMTech quote.",
  ].join("\n");
}
