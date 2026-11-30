"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  activeFiltersToQuery,
  applyFilters,
  facetOptions,
  parseActiveFilters,
  type ActiveFilters,
  type FacetKey,
  type FacetSpec,
} from "@/lib/filter";
import type { Project } from "@/lib/types";

interface GridState {
  items: Project[];
  facets: FacetSpec[];
  label: string;
  active: ActiveFilters;
  visibleIds: Set<string>;
  visibleItems: Project[];
  setFilter: (key: FacetKey, value: string) => void;
  clear: () => void;
}

const GridContext = createContext<GridState | null>(null);

function useGrid(): GridState {
  const ctx = useContext(GridContext);
  if (!ctx) throw new Error("Filter components must be inside FilterableGrid");
  return ctx;
}

/** The items that pass the active filters, in source order. Stable between renders. */
export function useFilteredItems(): Project[] {
  return useGrid().visibleItems;
}

/**
 * Filter state lives in the URL. Changes use history.replaceState so they add
 * no history entry; Next.js syncs useSearchParams with it.
 */
export function FilterableGrid({
  items,
  facets,
  label,
  children,
}: {
  items: Project[];
  facets: FacetSpec[];
  label: string;
  children: ReactNode;
}) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const paramString = searchParams.toString();

  const active = useMemo(
    () => parseActiveFilters(new URLSearchParams(paramString), facets, items),
    [paramString, facets, items],
  );
  const visibleIds = useMemo(
    () => new Set(applyFilters(items, active).map((p) => p.id)),
    [items, active],
  );

  const visibleItems = useMemo(
    () => items.filter((p) => visibleIds.has(p.id)),
    [items, visibleIds],
  );

  const write = useCallback(
    (next: ActiveFilters) => {
      const q = activeFiltersToQuery(next, facets);
      window.history.replaceState(null, "", pathname + (q ? `?${q}` : ""));
    },
    [facets, pathname],
  );
  const setFilter = useCallback(
    (key: FacetKey, value: string) => write({ ...active, [key]: value }),
    [active, write],
  );
  const clear = useCallback(() => write({}), [write]);

  const value = useMemo(
    () => ({
      items,
      facets,
      label,
      active,
      visibleIds,
      visibleItems,
      setFilter,
      clear,
    }),
    [items, facets, label, active, visibleIds, visibleItems, setFilter, clear],
  );
  return <GridContext.Provider value={value}>{children}</GridContext.Provider>;
}

export function FilterControls({ className = "" }: { className?: string }) {
  const { items, facets, active, setFilter } = useGrid();
  const baseId = useId();
  return (
    <div className={`flex flex-wrap gap-4 ${className}`.trim()}>
      {facets.map((f) => {
        const id = `${baseId}-${f.key}`;
        return (
          <div key={f.key} className="flex min-w-0 flex-col gap-1">
            <label htmlFor={id} className="text-muted text-sm">
              {f.label}
            </label>
            <select
              id={id}
              value={active[f.key] ?? ""}
              onChange={(e) => setFilter(f.key, e.target.value)}
              className="border-border bg-surface text-fg rounded-theme min-h-11 max-w-full min-w-40 border px-3 py-2 text-base"
            >
              <option value="">{f.allLabel}</option>
              {facetOptions(items, f.key).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}

export function FilterCount({
  noun = "projects",
  className = "",
}: {
  noun?: string;
  className?: string;
}) {
  const { items, visibleIds } = useGrid();
  return (
    <p aria-live="polite" className={`text-muted text-sm ${className}`.trim()}>
      Showing {visibleIds.size} of {items.length} {noun}
    </p>
  );
}

export function FilterResults({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const { label } = useGrid();
  return (
    <ul aria-label={label} className={className}>
      {children}
    </ul>
  );
}

export function FilterItem({
  id,
  children,
  className = "",
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const { visibleIds } = useGrid();
  return (
    <li hidden={!visibleIds.has(id)} className={className || undefined}>
      {children}
    </li>
  );
}

export function FilterEmpty({ children }: { children: ReactNode }) {
  const { visibleIds } = useGrid();
  return visibleIds.size === 0 ? <div>{children}</div> : null;
}

export function FilterClearButton({ className = "" }: { className?: string }) {
  const { clear } = useGrid();
  return (
    <button type="button" onClick={clear} className={className || undefined}>
      Clear filters
    </button>
  );
}
