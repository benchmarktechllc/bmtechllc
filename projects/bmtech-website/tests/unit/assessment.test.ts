import { describe, expect, it } from "vitest";
import {
  DIMENSIONS,
  bandFor,
  pickAgents,
  scoreAssessment,
  type AssessmentQuestion,
  type Dimension,
} from "../../src/core/assessment";
import type { Agent, Band } from "../../src/core/content/schema";
import { agents as realAgents } from "../../src/content";
import { assessmentQuestions, dimensionRecommendations } from "../../src/content/assessment";

const questions: AssessmentQuestion[] = DIMENSIONS.flatMap((dimension, d) =>
  [1, 2].map((n) => ({
    id: `q-${dimension}-${n}`,
    dimension,
    prompt: `Fixture question ${d * 2 + n}`,
    options: ["Not at all", "A little", "Mostly", "Fully"] as [string, string, string, string],
  })),
);

const agent = (id: string, readinessBands: Band[]): Agent => ({
  id,
  slug: id,
  name: id,
  functionId: "sales",
  summary: "fixture",
  industryIds: [],
  readinessBands,
  scriptedSteps: ["a"],
});
const fixtureAgents: Agent[] = [
  agent("a1", ["Ready"]),
  agent("a2", ["Foundations", "Emerging"]),
  agent("a3", ["Emerging"]),
  agent("a4", ["Foundations"]),
  agent("a5", ["Emerging", "Ready"]),
  agent("a6", ["Emerging"]),
  agent("a7", ["Foundations", "Emerging", "Ready"]),
];

/** Answers from per-dimension totals (each 0..6), split across the dimension's two questions. */
function byDimension(totals: [number, number, number, number, number]) {
  const answers: Record<string, number> = {};
  DIMENSIONS.forEach((dim, i) => {
    const t = totals[i]!;
    const first = Math.min(3, t);
    answers[`q-${dim}-1`] = first;
    answers[`q-${dim}-2`] = t - first;
  });
  return answers;
}
/** Answers summing to `sum` (0..30), filled greedily. */
function bySum(sum: number) {
  const answers: Record<string, number> = {};
  let left = sum;
  for (const q of questions) {
    const v = Math.min(3, left);
    answers[q.id] = v;
    left -= v;
  }
  return answers;
}
function score(answers: Record<string, number>, list: Agent[] = fixtureAgents) {
  const r = scoreAssessment(questions, answers, list);
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r.error)}`);
  return r.value;
}

describe("DIMENSIONS", () => {
  it("is ordered process, data, systems, team, risk", () => {
    expect([...DIMENSIONS]).toEqual(["process", "data", "systems", "team", "risk"]);
  });
});

describe("bandFor", () => {
  it.each([
    [0, "Foundations"],
    [39, "Foundations"],
    [40, "Emerging"],
    [69, "Emerging"],
    [70, "Ready"],
    [100, "Ready"],
  ])("%i -> %s", (s, band) => {
    expect(bandFor(s)).toBe(band);
  });
});

describe("scoreAssessment fixtures", () => {
  it.each([
    [0, 0, "Foundations"],
    [11, 37, "Foundations"],
    [12, 40, "Emerging"],
    [20, 67, "Emerging"],
    [21, 70, "Ready"],
    [30, 100, "Ready"],
  ])("sum %i -> score %i %s", (sum, expected, band) => {
    const r = score(bySum(sum));
    expect(r.score).toBe(expected);
    expect(r.band).toBe(band);
  });

  it("reports per-dimension scores in dimension order with max 6", () => {
    const r = score(byDimension([6, 5, 4, 1, 0]));
    expect(r.dimensions).toEqual([
      { id: "process", score: 6, max: 6 },
      { id: "data", score: 5, max: 6 },
      { id: "systems", score: 4, max: 6 },
      { id: "team", score: 1, max: 6 },
      { id: "risk", score: 0, max: 6 },
    ]);
  });

  it("picks the two lowest dimensions, lowest first", () => {
    expect(score(byDimension([6, 6, 0, 1, 6])).lowest).toEqual(["systems", "team"]);
    expect(score(byDimension([6, 6, 3, 0, 6])).lowest).toEqual(["team", "systems"]);
  });
  it("breaks ties by dimension order", () => {
    expect(score(byDimension([3, 3, 3, 3, 3])).lowest).toEqual(["process", "data"]);
    expect(score(byDimension([5, 2, 2, 2, 6])).lowest).toEqual(["data", "systems"]);
    expect(score(byDimension([6, 6, 6, 2, 2])).lowest).toEqual(["team", "risk"]);
  });

  it("suggests up to 3 agents for the band, in array order", () => {
    expect(score(bySum(0)).suggestedAgentIds).toEqual(["a2", "a4", "a7"]);
    expect(score(bySum(15)).suggestedAgentIds).toEqual(["a2", "a3", "a5"]);
    expect(score(bySum(30)).suggestedAgentIds).toEqual(["a1", "a5", "a7"]);
  });
  it("suggests fewer than 3 when fewer match", () => {
    expect(
      score(bySum(30), [agent("x", ["Ready"]), agent("y", ["Foundations"])]).suggestedAgentIds,
    ).toEqual(["x"]);
    expect(score(bySum(30), []).suggestedAgentIds).toEqual([]);
  });
  it("ignores unknown answer ids", () => {
    const r = scoreAssessment(questions, { ...bySum(30), bogus: 3 }, fixtureAgents);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.score).toBe(100);
  });
});

describe("scoreAssessment errors", () => {
  it("lists unanswered questions as missing", () => {
    const answers = bySum(30);
    delete answers["q-data-2"];
    const r = scoreAssessment(questions, answers, fixtureAgents);
    expect(r).toEqual({ ok: false, error: { missing: ["q-data-2"], invalid: [] } });
  });
  it("lists every question as missing for empty answers", () => {
    const r = scoreAssessment(questions, {}, fixtureAgents);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.missing).toEqual(questions.map((q) => q.id));
  });
  it.each([4, -1, 1.5, NaN, Infinity])("lists answer %s as invalid", (bad) => {
    const r = scoreAssessment(questions, { ...bySum(10), "q-risk-1": bad }, fixtureAgents);
    expect(r).toEqual({ ok: false, error: { missing: [], invalid: ["q-risk-1"] } });
  });
  it("treats an explicit undefined as missing", () => {
    const r = scoreAssessment(questions, { ...bySum(10), "q-risk-1": undefined }, fixtureAgents);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.missing).toEqual(["q-risk-1"]);
  });
  it("throws on a malformed question set", () => {
    expect(() => scoreAssessment(questions.slice(1), {}, fixtureAgents)).toThrow();
    expect(() => scoreAssessment([], {}, fixtureAgents)).toThrow();
    const lopsided = questions.map((q, i) =>
      i === 1 ? { ...q, dimension: "risk" as Dimension } : q,
    );
    expect(() => scoreAssessment(lopsided, bySum(10), fixtureAgents)).toThrow();
  });
});

describe("pickAgents", () => {
  it("returns the first n matching agents in array order", () => {
    expect(pickAgents(fixtureAgents, "Emerging", 2).map((a) => a.id)).toEqual(["a2", "a3"]);
    expect(pickAgents(fixtureAgents, "Ready").map((a) => a.id)).toEqual(["a1", "a5", "a7"]);
  });
  it("defaults n to 3 and returns fewer when few match", () => {
    expect(pickAgents(fixtureAgents, "Foundations")).toHaveLength(3);
    expect(pickAgents([agent("z", ["Ready"])], "Ready")).toHaveLength(1);
  });
});

describe("real catalog agents", () => {
  it.each(["Foundations", "Emerging", "Ready"] as Band[])(
    "has at least 3 suggestible agents for %s",
    (band) => {
      expect(pickAgents(realAgents, band, 3)).toHaveLength(3);
    },
  );
});

describe("real assessment content", () => {
  it("has 10 questions, 2 per dimension, 4 options each", () => {
    expect(assessmentQuestions).toHaveLength(10);
    for (const d of DIMENSIONS) {
      expect(assessmentQuestions.filter((q) => q.dimension === d)).toHaveLength(2);
    }
    for (const q of assessmentQuestions) {
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.options).toHaveLength(4);
      for (const o of q.options) expect(o.trim().length).toBeGreaterThan(0);
      expect(new Set(q.options).size).toBe(4);
    }
  });
  it("has unique question ids", () => {
    expect(new Set(assessmentQuestions.map((q) => q.id)).size).toBe(10);
  });
  it("has a recommendation for each of the 5 dimensions", () => {
    expect(Object.keys(dimensionRecommendations).sort()).toEqual([...DIMENSIONS].sort());
    for (const d of DIMENSIONS)
      expect(dimensionRecommendations[d].trim().length).toBeGreaterThan(20);
  });
  it("is accepted by the scorer", () => {
    const answers = Object.fromEntries(assessmentQuestions.map((q) => [q.id, 2]));
    expect(scoreAssessment(assessmentQuestions, answers, realAgents).ok).toBe(true);
  });
});
