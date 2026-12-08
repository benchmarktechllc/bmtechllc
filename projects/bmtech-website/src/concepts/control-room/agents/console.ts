import type { SimulatedRun, StepStatus } from "../../../core/simulation";

const stamp = (ms: number) => `[${(ms / 1000).toFixed(3).padStart(6, "0")}s]`;

/**
 * Pure, deterministic console transcript for a simulated run at the given progress.
 * Timestamps are cumulative step times, so they never decrease and lines only ever append.
 */
export function consoleLines(run: SimulatedRun, status: StepStatus): string[] {
  const n = run.steps.length;
  const lines = [`${stamp(0)} ${run.runId} started (agent ${run.agentId})`];
  let t = 0;
  for (const s of run.steps) {
    const reached = s.index < status.completed || s.index === status.active;
    if (!reached) break;
    lines.push(`${stamp(t)} step ${s.index + 1}/${n} begin: ${s.label}`);
    t += s.durationMs;
    if (s.index < status.completed) lines.push(`${stamp(t)} step ${s.index + 1}/${n} done`);
  }
  if (status.done) lines.push(`${stamp(run.totalMs)} run complete`);
  return lines;
}
