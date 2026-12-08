import { describe, expect, it } from "vitest";
import { STEP_TITLES as BLUEPRINT_TITLES } from "../../src/concepts/blueprint/assess/useAssessFlow";
import { STEP_TITLES as CR_TITLES } from "../../src/concepts/control-room/deploy/titles";
import { FLOW_STEPS } from "../../src/core/flow";

describe("step title maps cover every FLOW_STEPS id", () => {
  for (const [name, titles] of [
    ["Blueprint", BLUEPRINT_TITLES],
    ["Control Room", CR_TITLES],
  ] as const) {
    it(`${name}: exactly the flow steps, each a non-empty distinct title`, () => {
      expect(Object.keys(titles).sort()).toEqual([...FLOW_STEPS].sort());
      const values = FLOW_STEPS.map((s) => titles[s]);
      for (const v of values) expect(v.trim()).not.toBe("");
      expect(new Set(values).size).toBe(FLOW_STEPS.length);
    });
  }

  it("Control Room uses the deployment wording, in flow order", () => {
    expect(FLOW_STEPS.map((s) => CR_TITLES[s])).toEqual([
      "Impact",
      "Brief",
      "Readiness scan",
      "Readiness report",
      "Deployment window",
      "Deployment queued",
    ]);
  });
});
