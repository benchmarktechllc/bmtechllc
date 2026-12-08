import type { Agent } from "../content/schema";
import { crockford, fnv1a32 } from "../hash";
import { err, ok, type Result } from "../result";

export interface SimulatedStep {
  index: number;
  label: string;
  durationMs: number;
}

export interface SimulatedRun {
  agentId: string;
  runId: string;
  steps: SimulatedStep[];
  totalMs: number;
}

const MIN_MS = 400;
const SPAN_MS = 1201; // 400..1600 inclusive

/** Pure, deterministic simulated run: same agent and seed always give the same output. */
export function simulateAgentRun(agent: Agent, seed = ""): SimulatedRun {
  if (agent.scriptedSteps.length === 0)
    throw new RangeError(`Agent "${agent.id}" has no scripted steps.`);
  const base = `${agent.id}|${seed}`;
  const steps = agent.scriptedSteps.map((label, index) => ({
    index,
    label,
    durationMs: MIN_MS + (fnv1a32(`${base}|${index}`) % SPAN_MS),
  }));
  return {
    agentId: agent.id,
    runId: `RUN-${crockford(fnv1a32(base))}`,
    steps,
    totalMs: steps.reduce((n, s) => n + s.durationMs, 0),
  };
}

export function simulateRun(
  agents: readonly Agent[],
  agentId: string,
  seed = "",
): Result<SimulatedRun, "unknown-agent"> {
  const agent = agents.find((a) => a.id === agentId);
  return agent ? ok(simulateAgentRun(agent, seed)) : err("unknown-agent");
}

export interface StepStatus {
  /** Number of steps finished. */
  completed: number;
  /** Index of the running step, or null when finished. */
  active: number | null;
  done: boolean;
}

/** Pure: which steps are finished and which is running after `elapsedMs`. */
export function stepStatusAt(run: SimulatedRun, elapsedMs: number): StepStatus {
  const t = Math.max(0, elapsedMs);
  const n = run.steps.length;
  let end = 0;
  let completed = 0;
  for (const s of run.steps) {
    end += s.durationMs;
    if (t >= end) completed++;
    else break;
  }
  return completed >= n
    ? { completed: n, active: null, done: true }
    : { completed, active: completed, done: false };
}
