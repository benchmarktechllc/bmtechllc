"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { MethodStep } from "../../../core/content/schema";
import { pipelineIndexForKey } from "./pipeline";

export function Pipeline({ steps }: { steps: readonly MethodStep[] }) {
  const base = useId();
  const [index, setIndex] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const step = steps[index];

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const next = pipelineIndexForKey(e.key, index, steps.length);
    if (next === null) return;
    e.preventDefault();
    setIndex(next);
    refs.current[next]?.focus();
  }

  return (
    <div className="mt-8">
      <div
        role="tablist"
        aria-label="Protocol pipeline"
        className="flex flex-wrap gap-2 sm:flex-nowrap"
      >
        {steps.map((s, i) => {
          const selected = i === index;
          return (
            <button
              key={s.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${i}`}
              aria-selected={selected}
              aria-controls={`${base}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setIndex(i)}
              onKeyDown={onKeyDown}
              className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-cr border px-3 font-cr-mono text-sm motion-safe:transition-colors motion-safe:duration-150 ${
                selected
                  ? "border-cr-accent bg-cr-accent text-cr-accent-ink"
                  : "border-cr-line-strong bg-cr-surface text-cr-ink"
              }`}
            >
              <span aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
              {s.name}
            </button>
          );
        })}
      </div>
      {step ? (
        <div
          role="tabpanel"
          id={`${base}-panel`}
          aria-labelledby={`${base}-tab-${index}`}
          tabIndex={0}
          className="mt-4 rounded-cr border border-cr-line bg-cr-surface-raised p-5 motion-safe:animate-[cr-fade_150ms_ease-out]"
        >
          <p className="font-cr-mono text-sm text-cr-ink-muted">
            Stage {index + 1} of {steps.length}
          </p>
          <h2 className="mt-1 text-2xl font-semibold">{step.name}</h2>
          <p className="mt-3 max-w-prose text-cr-ink-muted">{step.summary}</p>
          <h3 className="mt-5 font-cr-mono text-sm text-cr-accent">Deliverables</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {step.deliverables.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
