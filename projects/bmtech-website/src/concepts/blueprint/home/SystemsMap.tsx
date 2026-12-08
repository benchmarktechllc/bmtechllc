"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";
import type { MapDepartment } from "./systems-map";

export function SystemsMap({ departments }: { departments: MapDepartment[] }) {
  const base = useId();
  const [selected, setSelected] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dept = departments[selected]!;
  const tabId = (i: number) => `${base}-tab-${departments[i]!.id}`;
  const panelId = (i: number) => `${base}-panel-${departments[i]!.id}`;

  function move(i: number) {
    setSelected(i);
    tabRefs.current[i]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const n = departments.length;
    const next: Record<string, number> = {
      ArrowRight: (selected + 1) % n,
      ArrowLeft: (selected - 1 + n) % n,
      Home: 0,
      End: n - 1,
    };
    const target = next[e.key];
    if (target === undefined) return;
    e.preventDefault();
    move(target);
  }

  return (
    <section aria-labelledby={`${base}-title`} className="mt-12">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id={`${base}-title`} className="font-bp-serif text-2xl font-bold">
          Systems map
        </h2>
        <SimulatedBadge className="rounded-bp border border-bp-accent px-2 py-0.5 font-bp-mono text-xs text-bp-accent-text" />
      </div>
      <p className="mt-2 max-w-prose text-bp-ink-muted">
        Illustrative map. Choose a department to see the example agents placed on it.
      </p>

      <div
        role="tablist"
        aria-label="Departments"
        onKeyDown={onKeyDown}
        className="mt-6 flex flex-wrap gap-2"
      >
        {departments.map((d, i) => {
          const on = i === selected;
          return (
            <button
              key={d.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={tabId(i)}
              aria-selected={on}
              aria-controls={panelId(i)}
              tabIndex={on ? 0 : -1}
              onClick={() => setSelected(i)}
              className={`min-h-11 rounded-bp border px-4 font-bp-sans text-sm motion-safe:transition-colors motion-safe:duration-(--bp-duration) ${
                on
                  ? "border-bp-accent bg-bp-accent text-bp-accent-ink"
                  : "border-bp-rule-strong bg-bp-paper text-bp-ink hover:border-bp-ink"
              }`}
            >
              {d.name}
            </button>
          );
        })}
      </div>

      <div
        key={dept.id}
        role="tabpanel"
        id={panelId(selected)}
        aria-labelledby={tabId(selected)}
        tabIndex={0}
        className="mt-4 rounded-bp border border-bp-rule bg-bp-paper-raised p-5 motion-safe:transition-opacity motion-safe:duration-(--bp-duration) motion-safe:ease-bp motion-safe:starting:opacity-0"
      >
        <h3 className="font-bp-serif text-xl font-bold">{dept.name}</h3>
        <p className="mt-1 max-w-prose text-bp-ink-muted">{dept.summary}</p>
        <ul className="mt-5 space-y-4">
          {dept.agents.map((a) => (
            <li key={a.id} className="flex gap-3">
              <svg
                aria-hidden="true"
                focusable="false"
                width="32"
                height="24"
                viewBox="0 0 32 24"
                className="mt-1 shrink-0 text-bp-accent-text"
              >
                <path d="M0 12H24" stroke="currentColor" strokeWidth="1.5" />
                <circle cx="27" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <div>
                <p className="font-bp-sans font-semibold">{a.name}</p>
                <p className="max-w-prose text-bp-ink-muted">{a.summary}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
