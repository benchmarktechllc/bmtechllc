import { describe, expect, it } from "vitest";
import { agents } from "../../src/content";
import { simulateAgentRun, stepStatusAt } from "../../src/core/simulation";
import { consoleLines } from "../../src/concepts/control-room/agents/console";

const run = simulateAgentRun(agents[0]!);
const ends = run.steps.reduce<number[]>((acc, s) => [...acc, (acc.at(-1) ?? 0) + s.durationMs], []);
const ts = (ms: number) => `[${(ms / 1000).toFixed(3).padStart(6, "0")}s]`;

describe("consoleLines", () => {
  const first = consoleLines(run, stepStatusAt(run, 0));

  it("starts with a [00.000s] line containing the runId", () => {
    expect(first[0]).toMatch(/^\[00\.000s\]/);
    expect(first[0]).toContain(run.runId);
  });
  it("at start shows the first step as running and no completed steps", () => {
    const text = first.join("\n");
    expect(text).toContain(run.steps[0]!.label);
    expect(text).not.toContain(run.steps[1]!.label);
    expect(text).not.toMatch(/complete/i);
  });
  it("uses cumulative timestamps for finished steps", () => {
    const lines = consoleLines(run, stepStatusAt(run, ends[1]!));
    const text = lines.join("\n");
    expect(text).toContain(ts(ends[0]!));
    expect(text).toContain(ts(ends[1]!));
    expect(text).toContain(run.steps[0]!.label);
    expect(text).toContain(run.steps[1]!.label);
  });
  it("timestamps never decrease", () => {
    const lines = consoleLines(run, stepStatusAt(run, run.totalMs));
    const stamps = lines.map((l) => Number(/^\[(\d+\.\d{3})s\]/.exec(l)?.[1]));
    expect(stamps.every((n) => Number.isFinite(n))).toBe(true);
    expect([...stamps].sort((a, b) => a - b)).toEqual(stamps);
  });
  it("when done lists every step and a completion line at totalMs", () => {
    const lines = consoleLines(run, stepStatusAt(run, run.totalMs));
    const text = lines.join("\n");
    for (const s of run.steps) expect(text).toContain(s.label);
    expect(lines.at(-1)).toMatch(/complete/i);
    expect(lines.at(-1)).toContain(ts(run.totalMs));
  });
  it("is deterministic and grows monotonically with progress", () => {
    const a = consoleLines(run, stepStatusAt(run, ends[0]! + 1));
    expect(a).toEqual(consoleLines(run, stepStatusAt(run, ends[0]! + 1)));
    const b = consoleLines(run, stepStatusAt(run, run.totalMs));
    expect(b.length).toBeGreaterThan(a.length);
    expect(b.slice(0, a.length - 1)).toEqual(a.slice(0, a.length - 1));
  });
  it("different agents give different runIds in the start line", () => {
    const other = simulateAgentRun(agents[1]!);
    expect(consoleLines(other, stepStatusAt(other, 0))[0]).toContain(other.runId);
    expect(other.runId).not.toBe(run.runId);
  });
});
