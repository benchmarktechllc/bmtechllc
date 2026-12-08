"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useId, useRef, type RefObject } from "react";
import {
  catalogFilterQuery,
  type CatalogFilter,
  filterAgents,
  parseCatalogFilter,
} from "../../../core/catalog";
import type { Agent, BusinessFunction, Industry } from "../../../core/content/schema";
import { NoResults } from "./NoResults";

interface Props {
  agents: readonly Agent[];
  functions: readonly BusinessFunction[];
  industries: readonly Industry[];
}

const selectClass =
  "mt-1 block min-h-11 w-full rounded-cr border border-cr-line-strong bg-cr-surface px-3 text-cr-ink";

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
  const fnLabel = (id: string) => functions.find((f) => f.id === id)?.name ?? id;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-end gap-4">
        <div className="min-w-48 flex-1">
          <label htmlFor={`${base}-fn`} className="font-cr-mono text-sm">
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
          <label htmlFor={`${base}-ind`} className="font-cr-mono text-sm">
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
          className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-5 disabled:text-cr-ink-muted"
        >
          Reset filters
        </button>
      </div>
      <p aria-live="polite" className="mt-4 font-cr-mono text-sm text-cr-ink-muted">
        {shown.length} {shown.length === 1 ? "agent" : "agents"} shown
      </p>
      {shown.length === 0 ? (
        <NoResults functionName={fnName} industryName={indName} onReset={onReset ?? (() => {})} />
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {shown.map((a) => (
            <li key={a.id} className="rounded-cr border border-cr-line bg-cr-surface p-5">
              <p className="font-cr-mono text-xs text-cr-ink-muted">{fnLabel(a.functionId)}</p>
              <h3 className="mt-1 text-lg font-semibold">
                <Link
                  href={`/control-room/agents/${a.slug}`}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center underline decoration-cr-line-strong underline-offset-4 hover:decoration-cr-accent"
                >
                  {a.name}
                </Link>
              </h3>
              <p className="mt-1 text-cr-ink-muted">{a.summary}</p>
            </li>
          ))}
        </ul>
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

export function AgentFilters(props: Props) {
  return (
    <Suspense fallback={<FilterView {...props} filter={NO_FILTER} />}>
      <Filters {...props} />
    </Suspense>
  );
}
