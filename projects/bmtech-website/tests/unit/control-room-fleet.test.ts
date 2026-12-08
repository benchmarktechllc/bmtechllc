import { describe, expect, it } from "vitest";
import { agents } from "../../src/content";
import { simulateAgentRun, stepStatusAt } from "../../src/core/simulation";
import { TICK_MS, fleetSnapshot, fleetSummary } from "../../src/concepts/control-room/fleet/fleet";

describe("fleetSnapshot", () => {
  it("exports a 1000 ms tick", () => {
    expect(TICK_MS).toBe(1000);
  });
  it("returns one row per agent in agent order", () => {
    const rows = fleetSnapshot(agents, 0);
    expect(rows.map((r) => r.agentId)).toEqual(agents.map((a) => a.id));
    expect(rows.map((r) => r.slug)).toEqual(agents.map((a) => a.slug));
    expect(rows.map((r) => r.name)).toEqual(agents.map((a) => a.name));
  });
  it("is deterministic", () => {
    for (const t of [0, 1, 7, 42, 500]) {
      expect(fleetSnapshot(agents, t)).toEqual(fleetSnapshot(agents, t));
    }
  });
  it("rows are internally consistent for many ticks", () => {
    for (let t = 0; t < 120; t++) {
      for (const r of fleetSnapshot(agents, t)) {
        const agent = agents.find((a) => a.id === r.agentId)!;
        expect(["idle", "running", "done"]).toContain(r.state);
        expect(r.total).toBe(agent.scriptedSteps.length);
        expect(r.completed).toBeGreaterThanOrEqual(0);
        expect(r.completed).toBeLessThanOrEqual(r.total);
        expect(r.runId).toMatch(/^RUN-[0-9A-Z]{6}$/);
        if (r.state === "running") {
          expect(r.completed).toBeLessThan(r.total);
          expect(r.stepLabel).toBe(agent.scriptedSteps[r.completed]);
        } else {
          expect(r.stepLabel).toBeNull();
        }
        if (r.state === "done") expect(r.completed).toBe(r.total);
        if (r.state === "idle") expect(r.completed).toBe(0);
      }
    }
  });
  it("runIds come from simulateAgentRun with a fleet-<cycle> seed", () => {
    const valid = new Set<string>();
    for (const a of agents)
      for (let c = 0; c < 200; c++) valid.add(simulateAgentRun(a, `fleet-${c}`).runId);
    for (let t = 0; t < 60; t++)
      for (const r of fleetSnapshot(agents, t)) expect(valid.has(r.runId)).toBe(true);
  });
  it("running rows agree with stepStatusAt for their run", () => {
    for (let t = 0; t < 60; t++)
      for (const r of fleetSnapshot(agents, t)) {
        if (r.state !== "running") continue;
        const agent = agents.find((a) => a.id === r.agentId)!;
        let ok = false;
        for (let c = 0; c < 200 && !ok; c++) {
          const run = simulateAgentRun(agent, `fleet-${c}`);
          if (run.runId !== r.runId) continue;
          ok = [...Array(Math.floor(run.totalMs / 100) + 1).keys()].some(
            (i) => stepStatusAt(run, i * 100).completed === r.completed,
          );
        }
        expect(ok).toBe(true);
      }
  });
  it("the fleet changes over time", () => {
    const seen = new Set<string>();
    for (let t = 0; t < 30; t++) seen.add(JSON.stringify(fleetSnapshot(agents, t)));
    expect(seen.size).toBeGreaterThan(5);
  });
  it("shows more than one state at some tick", () => {
    const states = new Set<string>();
    for (let t = 0; t < 120; t++) for (const r of fleetSnapshot(agents, t)) states.add(r.state);
    expect(states.has("running")).toBe(true);
    expect(states.size).toBeGreaterThanOrEqual(2);
  });
  it("handles a very large tick without throwing", () => {
    expect(fleetSnapshot(agents, 10_000_000)).toHaveLength(agents.length);
  });
});

describe("fleetSummary", () => {
  it("counts rows by state and totals them", () => {
    for (const t of [0, 3, 17, 90]) {
      const rows = fleetSnapshot(agents, t);
      const s = fleetSummary(rows);
      expect(s.total).toBe(rows.length);
      expect(s.running).toBe(rows.filter((r) => r.state === "running").length);
      expect(s.idle).toBe(rows.filter((r) => r.state === "idle").length);
      expect(s.done).toBe(rows.filter((r) => r.state === "done").length);
      expect(s.running + s.idle + s.done).toBe(s.total);
    }
  });
  it("handles an empty fleet", () => {
    expect(fleetSummary([])).toEqual({ total: 0, running: 0, idle: 0, done: 0 });
  });
});
