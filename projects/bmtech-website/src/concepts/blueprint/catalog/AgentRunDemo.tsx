"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Agent } from "../../../core/content/schema";
import { simulateAgentRun, stepStatusAt } from "../../../core/simulation";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";

type Phase = "idle" | "running" | "done";

export function AgentRunDemo({ agent }: { agent: Agent }) {
  const run = useMemo(() => simulateAgentRun(agent), [agent]);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const status = elapsed === null ? null : stepStatusAt(run, elapsed);
  const phase: Phase = status === null ? "idle" : status.done ? "done" : "running";

  function start() {
    clear();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setElapsed(run.totalMs);
      return;
    }
    setElapsed(0);
    let end = 0;
    for (const s of run.steps) {
      end += s.durationMs;
      const at = end;
      timers.current.push(setTimeout(() => setElapsed(at), at));
    }
  }

  const stateOf = (i: number) =>
    status === null || i > (status.active ?? run.steps.length)
      ? "pending"
      : i < status.completed
        ? "done"
        : "running";

  return (
    <section aria-labelledby="demo-title" className="mt-10">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="demo-title" className="font-bp-serif text-2xl font-bold">
          Simulated demo
        </h2>
        <SimulatedBadge className="rounded-bp border border-bp-accent px-2 py-0.5 font-bp-mono text-xs text-bp-accent-text" />
      </div>
      <p className="mt-2 max-w-prose text-bp-ink-muted">
        A scripted walk-through. Nothing is sent anywhere and no AI is called.
      </p>
      <ol className="mt-5 space-y-2">
        {run.steps.map((s) => {
          const st = stateOf(s.index);
          return (
            <li
              key={s.index}
              className="flex flex-wrap items-baseline justify-between gap-2 rounded-bp border border-bp-rule bg-bp-paper-raised px-4 py-3"
            >
              <span>{s.label}</span>
              <span className="font-bp-mono text-sm text-bp-ink-muted">{st}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4">
        <button
          type="button"
          onClick={start}
          className="inline-flex min-h-11 items-center rounded-bp bg-bp-accent px-5 text-bp-accent-ink"
        >
          {phase === "done" ? "Run again" : "Run simulated demo"}
        </button>
      </p>
      <p aria-live="polite" className="mt-3 font-bp-mono text-sm text-bp-ink-muted">
        {phase === "running" && "Simulated run started."}
        {phase === "done" && "Simulated run complete."}
      </p>
      {phase === "done" && (
        <p className="mt-1 font-bp-mono text-sm">
          Run ID: <span>{run.runId}</span>
        </p>
      )}
    </section>
  );
}
