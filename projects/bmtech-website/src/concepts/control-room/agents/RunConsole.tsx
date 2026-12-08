"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Agent } from "../../../core/content/schema";
import { simulateAgentRun, stepStatusAt } from "../../../core/simulation";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";
import { consoleLines } from "./console";

type Phase = "idle" | "running" | "done";

export function RunConsole({ agent }: { agent: Agent }) {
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
    <section aria-labelledby="console-title" className="mt-10">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="console-title" className="text-xl font-semibold">
          Run console
        </h2>
        <SimulatedBadge className="rounded-cr border border-cr-accent px-2 py-0.5 font-cr-mono text-xs text-cr-accent" />
      </div>
      <p className="mt-2 max-w-prose text-cr-ink-muted">
        A scripted walk-through. Nothing is sent anywhere and no AI is called.
      </p>
      <ol className="mt-5 space-y-2">
        {run.steps.map((s) => (
          <li
            key={s.index}
            className="flex flex-wrap items-baseline justify-between gap-2 rounded-cr border border-cr-line bg-cr-surface px-4 py-3"
          >
            <span>{s.label}</span>
            <span className="font-cr-mono text-sm text-cr-ink-muted">{stateOf(s.index)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4">
        <button
          type="button"
          onClick={start}
          className="inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 font-semibold text-cr-accent-ink"
        >
          {phase === "done" ? "Run again" : "Run simulated agent"}
        </button>
      </p>
      <p aria-live="polite" className="mt-3 font-cr-mono text-sm text-cr-ink-muted">
        {phase === "running" && "Simulated run started."}
        {phase === "done" && "Simulated run complete."}
      </p>
      {phase === "done" && (
        <p className="mt-1 font-cr-mono text-sm">
          Run ID: <span>{run.runId}</span>
        </p>
      )}
      <div
        role="group"
        aria-label="Console output"
        tabIndex={0}
        className="mt-4 max-h-72 overflow-y-auto rounded-cr border border-cr-line bg-cr-bg p-4"
      >
        <pre className="font-cr-mono text-sm break-words whitespace-pre-wrap text-cr-ink">
          {status === null
            ? "Console idle. Press Run simulated agent to start."
            : consoleLines(run, status).join("\n")}
        </pre>
      </div>
    </section>
  );
}
