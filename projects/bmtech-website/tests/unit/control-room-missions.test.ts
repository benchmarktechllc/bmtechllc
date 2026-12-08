import { describe, expect, it } from "vitest";
import { caseStudies } from "../../src/content";
import { crockford, fnv1a32 } from "../../src/core/hash";
import { missionCode, missionLog } from "../../src/concepts/control-room/missions/log";

describe("missionCode", () => {
  it("is MSN- plus 6 Crockford characters", () => {
    for (const s of caseStudies) expect(missionCode(s.id)).toMatch(/^MSN-[0-9A-HJKMNP-TV-Z]{6}$/);
  });
  it("is derived from the FNV-1a hash of the study id", () => {
    expect(missionCode("cs-support-queue")).toBe(`MSN-${crockford(fnv1a32("cs-support-queue"))}`);
  });
  it("is deterministic and unique across the 4 studies", () => {
    expect(missionCode("x")).toBe(missionCode("x"));
    expect(new Set(caseStudies.map((s) => missionCode(s.id))).size).toBe(caseStudies.length);
  });
});

describe("missionLog", () => {
  it("returns BRIEF, APPROACH, OUTCOME in order from the study text", () => {
    for (const s of caseStudies) {
      expect(missionLog(s)).toEqual([
        { phase: "BRIEF", text: s.challenge },
        { phase: "APPROACH", text: s.approach },
        { phase: "OUTCOME", text: s.outcome },
      ]);
    }
  });
  it("does not mutate the study", () => {
    const s = caseStudies[0]!;
    const copy = JSON.stringify(s);
    missionLog(s);
    expect(JSON.stringify(s)).toBe(copy);
  });
});
