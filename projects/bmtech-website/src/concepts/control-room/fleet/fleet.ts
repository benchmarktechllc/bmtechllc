import type { Agent } from "../../../core/content/schema";
import { fnv1a32 } from "../../../core/hash";
import { simulateAgentRun, stepStatusAt } from "../../../core/simulation";

/** Fleet clock: one simulated tick per second. */
export const TICK_MS = 1000;

export type FleetState = "idle" | "running" | "done";

export interface FleetRow {
  agentId: string;
  slug: string;
  name: string;
  state: FleetState;
  completed: number;
  total: number;
  /** From simulateAgentRun(agent, `fleet-<cycle>`). */
  runId: string;
  /** The running step's label; null unless running. */
  stepLabel: string | null;
}

export interface FleetSummary {
  total: number;
  running: number;
  idle: number;
  done: number;
}

const CYCLE_TICKS = 24;
const IDLE_LEAD_TICKS = 3;
const DONE_HOLD_TICKS = 5;

function rowAt(agent: Agent, tick: number): FleetRow {
  // Each agent has its own phase so the fleet never moves in lockstep.
  const shifted = tick + (fnv1a32(agent.id) % CYCLE_TICKS);
  const cycle = Math.floor(shifted / CYCLE_TICKS);
  const pos = shifted % CYCLE_TICKS;
  const run = simulateAgentRun(agent, `fleet-${cycle}`);
  const base = {
    agentId: agent.id,
    slug: agent.slug,
    name: agent.name,
    total: run.steps.length,
    runId: run.runId,
  };
  const idle: FleetRow = { ...base, state: "idle", completed: 0, stepLabel: null };
  if (pos < IDLE_LEAD_TICKS) return idle;

  const status = stepStatusAt(run, (pos - IDLE_LEAD_TICKS) * TICK_MS);
  if (!status.done) {
    return {
      ...base,
      state: "running",
      completed: status.completed,
      stepLabel: run.steps[status.completed]!.label,
    };
  }
  const doneEnd = IDLE_LEAD_TICKS + Math.ceil(run.totalMs / TICK_MS) + DONE_HOLD_TICKS;
  return pos < doneEnd
    ? { ...base, state: "done", completed: run.steps.length, stepLabel: null }
    : idle;
}

/** Pure and deterministic: one row per agent, in agent order, at simulated tick `tick`. */
export function fleetSnapshot(agents: readonly Agent[], tick: number): FleetRow[] {
  const t = Math.max(0, Math.floor(tick));
  return agents.map((a) => rowAt(a, t));
}

export function fleetSummary(rows: readonly FleetRow[]): FleetSummary {
  const count = (s: FleetState) => rows.filter((r) => r.state === s).length;
  return {
    total: rows.length,
    running: count("running"),
    idle: count("idle"),
    done: count("done"),
  };
}
