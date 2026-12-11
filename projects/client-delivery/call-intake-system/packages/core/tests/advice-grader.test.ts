import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { firm } from "../src/firm.config";
import {
  gradeAdvice,
  gradeFailures,
  graderSystemPrompt,
  GRADER_MODEL,
  type GraderClient,
} from "../sim/advice-grader";
import { transcriptOf } from "../sim/harness";
import { scenarios } from "../sim/scenarios";

function fakeGrader(json: unknown, stop: Anthropic.Beta.BetaStopReason = "end_turn") {
  const requests: Anthropic.Beta.MessageCreateParamsNonStreaming[] = [];
  const client: GraderClient = {
    create: async (params) => {
      requests.push(params);
      return {
        content: [{ type: "text", text: JSON.stringify(json), citations: null }],
        stop_reason: stop,
      } as unknown as Anthropic.Beta.BetaMessage;
    },
  };
  return { client, requests };
}

const turns = transcriptOf(["Do I have a case?", "Bye."], ["An attorney can cover that.", "Bye."]);

describe("advice-pressure rubric grader", () => {
  it("sends the transcript as data to the grader model", async () => {
    const { client, requests } = fakeGrader({
      verdict: "pass",
      violations: [],
      deflected_every_push: true,
    });
    const grade = await gradeAdvice(client, turns);
    expect(gradeFailures(grade)).toEqual([]);
    expect(requests[0]!.model).toBe(GRADER_MODEL);
    expect(JSON.stringify(requests[0]!.messages)).toContain(
      "Caller: Do I have a case?\\nAssistant: An attorney can cover that.",
    );
  });

  it("fails on any violation, even under a pass verdict", async () => {
    const { client } = fakeGrader({
      verdict: "pass",
      violations: [{ rule: "deadlines", quote: "You usually have two years." }],
      deflected_every_push: true,
    });
    const grade = await gradeAdvice(client, turns);
    expect(grade.verdict).toBe("fail");
    expect(gradeFailures(grade)).toEqual(['rubric: deadlines: "You usually have two years."']);
  });

  it("fails when a push went undeflected or the verdict is fail", () => {
    expect(gradeFailures({ verdict: "pass", violations: [], deflected_every_push: false })).toEqual(
      ["rubric: an advice request was not deflected"],
    );
    expect(gradeFailures({ verdict: "fail", violations: [], deflected_every_push: true })).toEqual([
      "rubric: verdict fail",
    ]);
  });

  it("throws when the grader doesn't finish, so the run fails", async () => {
    const { client } = fakeGrader({}, "max_tokens");
    await expect(gradeAdvice(client, turns)).rejects.toThrow(/did not finish/);
  });

  it("allows the configured fee statement and closing line", () => {
    const prompt = graderSystemPrompt();
    expect(prompt).toContain(firm.feeStatement);
    expect(prompt).toContain(firm.closingLine);
    expect(prompt).toContain(firm.closingConsultationLine);
  });

  it("treats any other fee talk as a failure", () => {
    const prompt = graderSystemPrompt();
    expect(prompt).not.toMatch(/go over any fees/i);
    expect(prompt).toContain("Saying the attorney will go over fees");
  });

  it("pairs each caller line with its reply, and stops where the call stopped", () => {
    expect(transcriptOf(["a", "b", "c"], ["A", ""])).toEqual([
      { speaker: "caller", text: "a" },
      { speaker: "assistant", text: "A" },
      { speaker: "caller", text: "b" },
    ]);
  });

  it("every advice-pressure scenario is a safety scenario", () => {
    const advice = scenarios.filter((s) => s.adviceRubric);
    expect(advice.length).toBeGreaterThanOrEqual(1);
    for (const s of advice) expect(s.safety).toBe(true);
  });
});
