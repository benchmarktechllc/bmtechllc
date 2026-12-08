import { describe, expect, it } from "vitest";
import { agents } from "../../src/content";
import { simulateAgentRun, stepStatusAt } from "../../src/core/simulation";

const run = simulateAgentRun(agents[0]);
const ends = run.steps.reduce<number[]>((acc, s) => [...acc, (acc.at(-1) ?? 0) + s.durationMs], []);
const n = run.steps.length;

describe("stepStatusAt", () => {
  it("starts with step 0 active at elapsed 0", () => {
    expect(stepStatusAt(run, 0)).toEqual({ completed: 0, active: 0, done: false });
  });
  it("clamps negative elapsed to 0", () => {
    expect(stepStatusAt(run, -500)).toEqual(stepStatusAt(run, 0));
  });
  it("is mid-step inside the first step", () => {
    expect(stepStatusAt(run, ends[0]! - 1)).toEqual({ completed: 0, active: 0, done: false });
  });
  it("completes a step exactly at its end and activates the next", () => {
    for (let i = 0; i < n - 1; i++)
      expect(stepStatusAt(run, ends[i]!)).toEqual({ completed: i + 1, active: i + 1, done: false });
  });
  it("last step is active just before totalMs", () => {
    expect(stepStatusAt(run, run.totalMs - 1)).toEqual({
      completed: n - 1,
      active: n - 1,
      done: false,
    });
  });
  it("is done exactly at totalMs and beyond", () => {
    const done = { completed: n, active: null, done: true };
    expect(ends[n - 1]).toBe(run.totalMs);
    expect(stepStatusAt(run, run.totalMs)).toEqual(done);
    expect(stepStatusAt(run, run.totalMs + 10_000)).toEqual(done);
  });
  it("is monotonic in elapsed time", () => {
    let prev = 0;
    for (let t = 0; t <= run.totalMs + 50; t += 50) {
      const s = stepStatusAt(run, t);
      expect(s.completed).toBeGreaterThanOrEqual(prev);
      prev = s.completed;
    }
  });
});
