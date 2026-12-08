"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useRef, type RefObject } from "react";
import {
  catalogFilterQuery,
  type CatalogFilter,
  filterAgents,
  parseCatalogFilter,
} from "../../../core/catalog";
import type { Agent, BusinessFunction, Industry } from "../../../core/content/schema";
import { AgentList } from "./AgentList";
import { NoResults } from "./NoResults";

interface Props {
  agents: readonly Agent[];
  functions: readonly BusinessFunction[];
  industries: readonly Industry[];
}

const selectClass =
  "mt-1 block min-h-11 w-full rounded-bp border border-bp-rule-strong bg-bp-paper px-3 text-bp-ink";

interface ViewProps extends Props {
  filter: CatalogFilter;
  /** Undefined in the prerender fallback: controls render disabled so layout matches the live page. */
  onApply?: (next: CatalogFilter) => void;
  onReset?: () => void;
  fnRef?: RefObject<HTMLSelectElement | null>;
}

function FilterView({ agents, functions, industries, filter, onApply, onReset, fnRef }: ViewProps) {
  const base = useId();
  const shown = filterAgents(agents, filter);
  const disabled = !onApply;
  const fnName = functions.find((f) => f.id === filter.functionId)?.name ?? null;
  const indName = industries.find((i) => i.id === filter.industryId)?.name ?? null;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div className="min-w-48 flex-1">
          <label htmlFor={`${base}-fn`} className="font-bp-mono text-sm">
            Function
          </label>
          <select
            ref={fnRef}
            id={`${base}-fn`}
            className={selectClass}
            disabled={disabled}
            value={filter.functionId ?? ""}
            onChange={(e) => onApply?.({ ...filter, functionId: e.target.value || null })}
          >
            <option value="">All functions</option>
            {functions.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-48 flex-1">
          <label htmlFor={`${base}-ind`} className="font-bp-mono text-sm">
            Industry
          </label>
          <select
            id={`${base}-ind`}
            className={selectClass}
            disabled={disabled}
            value={filter.industryId ?? ""}
            onChange={(e) => onApply?.({ ...filter, industryId: e.target.value || null })}
          >
            <option value="">All industries</option>
            {industries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onReset}
          className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-5"
        >
          Reset filters
        </button>
      </div>
      <p aria-live="polite" className="mt-4 font-bp-mono text-sm text-bp-ink-muted">
        {shown.length} {shown.length === 1 ? "agent" : "agents"} shown
      </p>
      {shown.length === 0 ? (
        <NoResults functionName={fnName} industryName={indName} onReset={onReset ?? (() => {})} />
      ) : (
        <AgentList agents={shown} functions={functions} />
      )}
    </>
  );
}

const NO_FILTER: CatalogFilter = { functionId: null, industryId: null };

function Filters(props: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fnRef = useRef<HTMLSelectElement>(null);
  const filter = parseCatalogFilter(
    new URLSearchParams(params.toString()),
    props.functions.map((f) => f.id),
    props.industries.map((i) => i.id),
  );

  function apply(next: CatalogFilter) {
    router.push(`${pathname}${catalogFilterQuery(next)}`, { scroll: false });
  }
  function reset() {
    // No history entry when nothing is set; focus still moves to Function.
    if (filter.functionId !== null || filter.industryId !== null) apply(NO_FILTER);
    fnRef.current?.focus();
  }

  return <FilterView {...props} filter={filter} onApply={apply} onReset={reset} fnRef={fnRef} />;
}

export function CatalogFilters(props: Props) {
  return (
    <Suspense fallback={<FilterView {...props} filter={NO_FILTER} />}>
      <Filters {...props} />
    </Suspense>
  );
}
