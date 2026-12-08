import { describe, expect, it } from "vitest";
import { agents, caseStudies } from "../../src/content";
import { caseStudiesForAgent } from "../../src/core/work";

describe("caseStudiesForAgent", () => {
  it("returns the case studies that reference the agent", () => {
    expect(caseStudiesForAgent(caseStudies, "ticket-triager").map((c) => c.id)).toEqual([
      "cs-support-queue",
    ]);
    expect(caseStudiesForAgent(caseStudies, "lead-qualifier").map((c) => c.id)).toEqual([
      "cs-advisory-proposals",
    ]);
  });
  it("returns [] for an agent with no case study or an unknown id", () => {
    expect(caseStudiesForAgent(caseStudies, "candidate-screener")).toEqual([]);
    expect(caseStudiesForAgent(caseStudies, "nope")).toEqual([]);
    expect(caseStudiesForAgent(caseStudies, "__proto__")).toEqual([]);
  });
  it("keeps content order and does not mutate input", () => {
    const copy = structuredClone(caseStudies);
    for (const a of agents) {
      const r = caseStudiesForAgent(caseStudies, a.id);
      const expected = caseStudies.filter((c) => c.agentIds.includes(a.id));
      expect(r.map((c) => c.id)).toEqual(expected.map((c) => c.id));
    }
    expect(caseStudies).toEqual(copy);
  });
});

describe("authorityArticles", () => {
  it("is non-empty for the real content and throws on an unknown tag id", async () => {
    const { articles, tags } = await import("../../src/content");
    const { authorityArticles } = await import("../../src/core/work");
    expect(authorityArticles(articles, tags).length).toBeGreaterThan(0);
    expect(() => authorityArticles(articles, tags, ["renamed-tag"])).toThrow(/renamed-tag/);
  });
});
