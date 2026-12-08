import { describe, expect, it } from "vitest";
import {
  ROI_DEFAULTS,
  ROI_LIMITS,
  computeRoi,
  parseRoiField,
  validateRoiInputs,
  type RoiField,
  type RoiInputs,
} from "../../src/core/roi";

const FIELDS: RoiField[] = [
  "people",
  "hoursPerWeek",
  "hourlyCost",
  "automationShare",
  "implementationCost",
  "monthlyRunCost",
];
const withField = (f: RoiField, v: number): RoiInputs => ({ ...ROI_DEFAULTS, [f]: v });

function ok(inputs: RoiInputs) {
  const r = computeRoi(inputs);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.error)}`);
  return r.value;
}

describe("ROI constants", () => {
  it("has the approved defaults", () => {
    expect(ROI_DEFAULTS).toEqual({
      people: 5,
      hoursPerWeek: 6,
      hourlyCost: 45,
      automationShare: 40,
      implementationCost: 15000,
      monthlyRunCost: 300,
    });
  });
  it("has the approved limits", () => {
    expect(ROI_LIMITS).toEqual({
      people: 10000,
      hoursPerWeek: 80,
      hourlyCost: 1000,
      automationShare: 100,
      implementationCost: 10_000_000,
      monthlyRunCost: 1_000_000,
    });
  });
});

describe("parseRoiField", () => {
  it("parses numbers", () => {
    expect(parseRoiField("12")).toBe(12);
    expect(parseRoiField(" 3.5 ")).toBe(3.5);
    expect(parseRoiField("0")).toBe(0);
  });
  it.each(["", "   ", "abc", "12abc", "--1"])("returns NaN for %j", (raw) => {
    expect(parseRoiField(raw)).toBeNaN();
  });
});

describe("computeRoi with defaults", () => {
  it("matches the fixture", () => {
    const b = ok(ROI_DEFAULTS);
    expect(b.inputs).toEqual(ROI_DEFAULTS);
    expect(b.clamped).toEqual([]);
    expect(b.annualHoursSaved).toBe(624);
    expect(b.annualSavings).toBe(28080);
    expect(b.annualRunCost).toBe(3600);
    expect(b.netAnnualBenefit).toBe(24480);
    expect(b.paybackMonths).toBeCloseTo(7.35, 2);
    expect(b.firstYearRoiPct).toBeCloseTo(63.2, 1);
  });
});

describe("validation", () => {
  it("accepts the defaults", () => {
    expect(validateRoiInputs(ROI_DEFAULTS).ok).toBe(true);
  });
  it.each(FIELDS)("rejects negative %s", (f) => {
    const r = computeRoi(withField(f, -1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error[f]).toEqual(expect.any(String));
  });
  it.each(FIELDS)("rejects NaN and infinities for %s", (f) => {
    for (const v of [NaN, Infinity, -Infinity]) {
      const r = computeRoi(withField(f, v));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error[f]).toBeTruthy();
    }
  });
  it.each(FIELDS.filter((f) => f !== "automationShare"))("rejects %s over its maximum", (f) => {
    const r = computeRoi(withField(f, ROI_LIMITS[f] + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error[f]).toBeTruthy();
  });
  it.each(FIELDS.filter((f) => f !== "automationShare"))("accepts %s at its maximum", (f) => {
    expect(computeRoi(withField(f, ROI_LIMITS[f])).ok).toBe(true);
  });
  it("reports errors only for the offending fields", () => {
    const r = computeRoi({ ...ROI_DEFAULTS, people: -1, hourlyCost: NaN });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.error).sort()).toEqual(["hourlyCost", "people"]);
  });
  it("rejects negative automationShare", () => {
    const r = computeRoi(withField("automationShare", -5));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.automationShare).toBeTruthy();
  });
  it("clamps automationShare above 100 and lists it", () => {
    const b = ok(withField("automationShare", 150));
    expect(b.clamped).toEqual(["automationShare"]);
    expect(b.inputs.automationShare).toBe(100);
    expect(b.annualHoursSaved).toBe(5 * 6 * 52);
  });
  it("does not list automationShare of exactly 100 as clamped", () => {
    expect(ok(withField("automationShare", 100)).clamped).toEqual([]);
  });
});

describe("edge cases", () => {
  it("payback is null when net benefit is zero", () => {
    // 5*6*52*0.4*45 = 28080 savings; run cost 2340/month = 28080/year
    const b = ok({ ...ROI_DEFAULTS, monthlyRunCost: 2340 });
    expect(b.netAnnualBenefit).toBe(0);
    expect(b.paybackMonths).toBeNull();
  });
  it("payback is null when net benefit is negative", () => {
    const b = ok({ ...ROI_DEFAULTS, monthlyRunCost: 5000 });
    expect(b.netAnnualBenefit).toBeLessThan(0);
    expect(b.paybackMonths).toBeNull();
    expect(b.firstYearRoiPct).toEqual(expect.any(Number));
  });
  it("payback is 0 when implementation is free and net is positive", () => {
    const b = ok({ ...ROI_DEFAULTS, implementationCost: 0 });
    expect(b.paybackMonths).toBe(0);
  });
  it("ROI is null when implementation cost is 0", () => {
    expect(ok({ ...ROI_DEFAULTS, implementationCost: 0 }).firstYearRoiPct).toBeNull();
  });
  it("zero automationShare gives zero savings and no payback", () => {
    const b = ok(withField("automationShare", 0));
    expect(b.annualSavings).toBe(0);
    expect(b.paybackMonths).toBeNull();
  });
  it("every output number is finite at the extremes", () => {
    const maxed: RoiInputs = { ...ROI_LIMITS };
    const zeroed: RoiInputs = {
      people: 0,
      hoursPerWeek: 0,
      hourlyCost: 0,
      automationShare: 0,
      implementationCost: 0,
      monthlyRunCost: 0,
    };
    for (const inputs of [maxed, zeroed, { ...ROI_DEFAULTS, implementationCost: 1 }]) {
      const b = ok(inputs);
      for (const n of [
        b.annualHoursSaved,
        b.annualSavings,
        b.annualRunCost,
        b.netAnnualBenefit,
        b.paybackMonths,
        b.firstYearRoiPct,
      ]) {
        if (n !== null) expect(Number.isFinite(n)).toBe(true);
      }
    }
  });
});
