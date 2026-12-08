import { describe, expect, it } from "vitest";
import {
  GOALS,
  TEAM_SIZES,
  isAssessmentAnswers,
  isChosenSlot,
  isFlowStep,
  isIntakeAnswers,
  isRoiInputs,
  resolveStep,
  restoreSlot,
  validateIntake,
  type IntakeAnswers,
} from "../../src/core/flow";
import { ROI_DEFAULTS } from "../../src/core/roi";
import { generateSlots, referenceCode } from "../../src/core/scheduler";

const industryIds = ["healthcare", "manufacturing"];
const functionIds = ["sales", "finance"];
const questionIds = ["process-1", "process-2", "data-1"];

const fullIntake: IntakeAnswers = {
  industryId: "healthcare",
  functionId: "sales",
  teamSize: TEAM_SIZES[0],
  goal: GOALS[0],
};

describe("constants", () => {
  it("has the 4 team sizes and 4 goals from the plan", () => {
    expect([...TEAM_SIZES]).toEqual(["1-10", "11-50", "51-200", "200+"]);
    expect(GOALS).toHaveLength(4);
    expect(new Set(GOALS).size).toBe(4);
  });
});

describe("isRoiInputs", () => {
  it("accepts the defaults", () => expect(isRoiInputs(ROI_DEFAULTS)).toBe(true));
  it("rejects non-objects, missing, non-number and non-finite fields", () => {
    expect(isRoiInputs(null)).toBe(false);
    expect(isRoiInputs("x")).toBe(false);
    expect(isRoiInputs([])).toBe(false);
    const { people: _p, ...missing } = ROI_DEFAULTS;
    expect(isRoiInputs(missing)).toBe(false);
    expect(isRoiInputs({ ...ROI_DEFAULTS, people: "5" })).toBe(false);
    expect(isRoiInputs({ ...ROI_DEFAULTS, people: NaN })).toBe(false);
    expect(isRoiInputs({ ...ROI_DEFAULTS, hourlyCost: Infinity })).toBe(false);
  });
});

describe("isIntakeAnswers", () => {
  it("accepts all-null and a complete valid intake", () => {
    const empty = { industryId: null, functionId: null, teamSize: null, goal: null };
    expect(isIntakeAnswers(empty, industryIds, functionIds)).toBe(true);
    expect(isIntakeAnswers(fullIntake, industryIds, functionIds)).toBe(true);
  });
  it("rejects unknown ids, bad enums, missing keys and non-objects", () => {
    expect(isIntakeAnswers({ ...fullIntake, industryId: "nope" }, industryIds, functionIds)).toBe(
      false,
    );
    expect(isIntakeAnswers({ ...fullIntake, functionId: "nope" }, industryIds, functionIds)).toBe(
      false,
    );
    expect(isIntakeAnswers({ ...fullIntake, teamSize: "5" }, industryIds, functionIds)).toBe(false);
    expect(isIntakeAnswers({ ...fullIntake, goal: "world peace" }, industryIds, functionIds)).toBe(
      false,
    );
    const { goal: _g, ...noGoal } = fullIntake;
    expect(isIntakeAnswers(noGoal, industryIds, functionIds)).toBe(false);
    expect(isIntakeAnswers(undefined, industryIds, functionIds)).toBe(false);
    expect(isIntakeAnswers([], industryIds, functionIds)).toBe(false);
  });
});

describe("isAssessmentAnswers", () => {
  it("accepts empty, partial and full-range integer answers", () => {
    expect(isAssessmentAnswers({}, questionIds)).toBe(true);
    expect(isAssessmentAnswers({ "process-1": 0, "data-1": 3 }, questionIds)).toBe(true);
  });
  it("rejects unknown ids, out-of-range, non-integer and non-number values", () => {
    expect(isAssessmentAnswers({ bogus: 1 }, questionIds)).toBe(false);
    expect(isAssessmentAnswers({ "process-1": 4 }, questionIds)).toBe(false);
    expect(isAssessmentAnswers({ "process-1": -1 }, questionIds)).toBe(false);
    expect(isAssessmentAnswers({ "process-1": 1.5 }, questionIds)).toBe(false);
    expect(isAssessmentAnswers({ "process-1": "1" }, questionIds)).toBe(false);
    expect(isAssessmentAnswers(null, questionIds)).toBe(false);
    expect(isAssessmentAnswers([], questionIds)).toBe(false);
  });
});

describe("isChosenSlot", () => {
  it("accepts null and a well-formed choice", () => {
    expect(isChosenSlot(null)).toBe(true);
    expect(isChosenSlot({ slotId: "2027-03-04T10:00", referenceCode: "SIM-ABC123" })).toBe(true);
  });
  it("rejects malformed values", () => {
    expect(isChosenSlot(undefined)).toBe(false);
    expect(isChosenSlot({ slotId: "x" })).toBe(false);
    expect(isChosenSlot({ slotId: 1, referenceCode: "SIM-ABC123" })).toBe(false);
    expect(isChosenSlot("x")).toBe(false);
  });
});

describe("isFlowStep", () => {
  it("accepts the six steps only", () => {
    for (const s of ["roi", "intake", "assessment", "result", "schedule", "confirmed"]) {
      expect(isFlowStep(s)).toBe(true);
    }
    expect(isFlowStep("done")).toBe(false);
    expect(isFlowStep(null)).toBe(false);
    expect(isFlowStep(3)).toBe(false);
  });
});

describe("validateIntake", () => {
  it("returns ok for a complete intake", () => {
    const r = validateIntake(fullIntake);
    expect(r.ok).toBe(true);
  });
  it("lists every missing field", () => {
    const r = validateIntake({ industryId: null, functionId: null, teamSize: null, goal: null });
    expect(r).toEqual({
      ok: false,
      error: { missing: ["industryId", "functionId", "teamSize", "goal"] },
    });
  });
  it("lists only the missing fields", () => {
    const r = validateIntake({ ...fullIntake, teamSize: null, goal: null });
    expect(r).toEqual({ ok: false, error: { missing: ["teamSize", "goal"] } });
  });
});

describe("restoreSlot", () => {
  const slots = generateSlots(() => new Date(2027, 2, 3, 9, 0, 0));
  const available = slots.find((s) => s.available)!;
  const unavailable = slots.find((s) => !s.available)!;
  const chosen = (id: string) => ({ slotId: id, referenceCode: referenceCode(id) });

  it("returns the choice when the slot is still generated and available", () => {
    expect(restoreSlot(slots, chosen(available.id))).toEqual(chosen(available.id));
  });
  it("returns null for null, an ungenerated slot, or an unavailable slot", () => {
    expect(restoreSlot(slots, null)).toBeNull();
    expect(restoreSlot(slots, chosen("2020-01-01T10:00"))).toBeNull();
    expect(restoreSlot(slots, chosen(unavailable.id))).toBeNull();
  });
  it("returns null when the clock has moved past the stored slot", () => {
    const later = generateSlots(() => new Date(2027, 5, 1, 9, 0, 0));
    expect(restoreSlot(later, chosen(available.id))).toBeNull();
  });
});

describe("resolveStep", () => {
  const all = { intakeComplete: true, assessmentComplete: true, slotValid: true };
  const none = { intakeComplete: false, assessmentComplete: false, slotValid: false };

  it("keeps the stored step when its data is present", () => {
    for (const s of ["roi", "intake", "assessment", "result", "schedule", "confirmed"] as const) {
      expect(resolveStep(s, all)).toBe(s);
    }
  });
  it("never blocks roi or intake", () => {
    expect(resolveStep("roi", none)).toBe("roi");
    expect(resolveStep("intake", none)).toBe("intake");
  });
  it("falls back to intake when it is incomplete for later steps", () => {
    for (const s of ["assessment", "result", "schedule", "confirmed"] as const) {
      expect(resolveStep(s, none)).toBe("intake");
    }
  });
  it("falls back to assessment when answers are incomplete for result and later", () => {
    const f = { ...all, assessmentComplete: false };
    expect(resolveStep("assessment", f)).toBe("assessment");
    for (const s of ["result", "schedule", "confirmed"] as const) {
      expect(resolveStep(s, f)).toBe("assessment");
    }
  });
  it("falls back to schedule when the confirmed slot is no longer valid", () => {
    expect(resolveStep("confirmed", { ...all, slotValid: false })).toBe("schedule");
    expect(resolveStep("schedule", { ...all, slotValid: false })).toBe("schedule");
  });
  it("picks the earliest incomplete step", () => {
    expect(resolveStep("confirmed", { ...none, assessmentComplete: true })).toBe("intake");
  });
});
