"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Agent } from "../../../core/content/schema";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";
import { TICK_MS, fleetSnapshot, fleetSummary } from "./fleet";
import { FleetIndicator } from "./FleetIndicator";

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const clock = (tick: number) =>
  `T+${String(Math.floor(tick / 60)).padStart(2, "0")}:${String(tick % 60).padStart(2, "0")}`;

export function FleetDashboard({ agents }: { agents: readonly Agent[] }) {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const live = !reduced && !paused;

  // Timers start only after mount and never under reduced motion.
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, [live]);

  const rows = useMemo(() => fleetSnapshot(agents, tick), [agents, tick]);
  const sum = fleetSummary(rows);

  return (
    <section
      aria-labelledby="fleet-title"
      className="rounded-cr border border-cr-line bg-cr-surface p-4 lg:p-6"
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="fleet-title" className="font-cr-mono text-xl font-semibold">
          Fleet status
        </h2>
        <SimulatedBadge className="rounded-cr border border-cr-accent px-2 py-0.5 font-cr-mono text-xs text-cr-accent" />
        <span className="font-cr-mono text-sm text-cr-ink-muted">{clock(tick)}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 font-cr-mono text-sm">
        <span>{sum.running} running</span>
        <span>{sum.done} done</span>
        <span>{sum.idle} idle</span>
        {reduced ? (
          <span className="text-cr-warn">Paused (reduced motion)</span>
        ) : (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-4 hover:border-cr-accent"
          >
            {paused ? "Resume" : "Pause"}
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-cr-ink-muted">
        Scripted activity, not live systems. Nothing here is connected to anything real.
      </p>
      <ul className="mt-4 divide-y divide-cr-line border-y border-cr-line">
        {rows.map((r) => (
          <li
            key={r.agentId}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,12rem)_6.5rem_4rem_minmax(0,1fr)_6.5rem]"
          >
            <Link
              href={`/control-room/agents/${r.slug}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center font-semibold underline decoration-cr-line-strong underline-offset-4 hover:decoration-cr-accent"
            >
              {r.name}
            </Link>
            <FleetIndicator state={r.state} />
            <span className="font-cr-mono text-sm text-cr-ink-muted">
              {r.completed}/{r.total}
            </span>
            <span className="col-span-2 min-w-0 text-sm break-words text-cr-ink-muted sm:col-span-1">
              {r.stepLabel ?? (r.state === "done" ? "Run finished" : "Waiting for work")}
            </span>
            <span className="font-cr-mono text-xs text-cr-ink-muted">
              {r.state === "idle" ? "no active run" : r.runId}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
