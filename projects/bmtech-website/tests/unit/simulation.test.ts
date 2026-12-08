import { describe, expect, it } from "vitest";
import { agents } from "../../src/content";
import type { Agent } from "../../src/core/content/schema";
import { simulateAgentRun, simulateRun } from "../../src/core/simulation";

describe("simulateAgentRun", () => {
  it("is deterministic for identical input", () => {
    for (const a of agents) {
      expect(simulateAgentRun(a)).toEqual(simulateAgentRun(a));
      expect(simulateAgentRun(a, "x")).toEqual(simulateAgentRun(a, "x"));
    }
  });

  it("covers every content agent with well-formed output", () => {
    expect(agents.length).toBe(12);
    for (const a of agents) {
      const run = simulateAgentRun(a);
      expect(run.agentId).toBe(a.id);
      expect(run.runId).toMatch(/^RUN-[0-9A-HJKMNP-TV-Z]{6}$/);
      expect(run.steps.map((s) => s.label)).toEqual(a.scriptedSteps);
      run.steps.forEach((s, i) => {
        expect(s.index).toBe(i);
        expect(Number.isInteger(s.durationMs)).toBe(true);
        expect(s.durationMs).toBeGreaterThanOrEqual(400);
        expect(s.durationMs).toBeLessThanOrEqual(1600);
      });
      expect(run.totalMs).toBe(run.steps.reduce((n, s) => n + s.durationMs, 0));
    }
  });

  it("pins golden values (independently computed FNV-1a 32 / Crockford)", () => {
    const lead = agents.find((a) => a.id === "lead-qualifier")!;
    const g = simulateAgentRun(lead, "golden");
    expect(g.runId).toBe("RUN-37CVXZ");
    expect(g.steps[0]!.durationMs).toBe(1360);
    expect(g.steps[1]!.durationMs).toBe(510);
    const d = simulateAgentRun(lead);
    expect(d.runId).toBe("RUN-JHWZFE");
    expect([d.steps[0]!.durationMs, d.steps[1]!.durationMs]).toEqual([527, 1377]);
    const triage = agents.find((a) => a.id === "ticket-triager")!;
    const t = simulateAgentRun(triage, "golden");
    expect(t.runId).toBe("RUN-F9VB1Z");
    expect([t.steps[0]!.durationMs, t.steps[1]!.durationMs]).toEqual([1011, 1362]);
  });

  it("a different seed gives a different runId", () => {
    const a = agents[0];
    const ids = new Set(["", "a", "b", "c", "seed-1"].map((s) => simulateAgentRun(a, s).runId));
    expect(ids.size).toBe(5);
  });

  it("different agents get different runIds for the same seed", () => {
    expect(new Set(agents.map((a) => simulateAgentRun(a).runId)).size).toBe(agents.length);
  });

  it("does not mutate the agent", () => {
    const a = structuredClone(agents[0]);
    simulateAgentRun(agents[0], "s");
    expect(agents[0]).toEqual(a);
  });

  it("throws when scriptedSteps is empty", () => {
    const empty = { ...agents[0], scriptedSteps: [] } as Agent;
    expect(() => simulateAgentRun(empty)).toThrow();
  });
});

describe("simulateRun", () => {
  it("returns ok with the same run as simulateAgentRun", () => {
    const r = simulateRun(agents, agents[1].id, "s");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual(simulateAgentRun(agents[1], "s"));
  });
  it("returns unknown-agent for a missing id", () => {
    expect(simulateRun(agents, "nope")).toEqual({ ok: false, error: "unknown-agent" });
    expect(simulateRun(agents, "")).toEqual({ ok: false, error: "unknown-agent" });
  });
});
