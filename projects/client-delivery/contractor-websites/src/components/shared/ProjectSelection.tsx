"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { useFilteredItems } from "./FilterableGrid";

export type SelectionOrigin = "map" | "list";

interface SelectionValue {
  /** The selected project id, or null. Always one of the currently visible projects. */
  selectedId: string | null;
  /** Where the latest selection came from. */
  origin: SelectionOrigin | null;
  /** Increments on every select, so the same project can be revealed again. */
  seq: number;
  select: (id: string, origin: SelectionOrigin) => void;
  clear: () => void;
}

const SelectionContext = createContext<SelectionValue | null>(null);

interface Picked {
  id: string;
  origin: SelectionOrigin;
  seq: number;
}

/**
 * Shares one selected project between the map and the card list. Render it inside
 * FilterableGrid: the selection is derived, so it clears itself when filters hide
 * the selected project.
 */
export function ProjectSelectionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const visible = useFilteredItems();
  const [picked, setPicked] = useState<Picked | null>(null);

  const select = useCallback((id: string, origin: SelectionOrigin) => {
    setPicked((prev) => ({ id, origin, seq: (prev?.seq ?? 0) + 1 }));
  }, []);
  const clear = useCallback(() => setPicked(null), []);

  const value = useMemo<SelectionValue>(() => {
    const active =
      picked && visible.some((p) => p.id === picked.id) ? picked : null;
    return {
      selectedId: active?.id ?? null,
      origin: active?.origin ?? null,
      seq: picked?.seq ?? 0,
      select,
      clear,
    };
  }, [picked, visible, select, clear]);

  return (
    <SelectionContext.Provider value={value}>
      {children}
    </SelectionContext.Provider>
  );
}

export function useProjectSelection(): SelectionValue {
  const ctx = useContext(SelectionContext);
  if (!ctx) {
    throw new Error(
      "useProjectSelection must be inside ProjectSelectionProvider",
    );
  }
  return ctx;
}

/**
 * Wraps one project card. Marks it with aria-current when selected and, when the
 * selection came from the map, scrolls it into view. Works without a provider
 * (the no-JavaScript grid) as a plain wrapper.
 */
export function SelectionTarget({
  id,
  children,
  className = "",
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const ctx = useContext(SelectionContext);
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const selected = ctx?.selectedId === id;
  const fromMap = ctx?.origin === "map";
  const seq = ctx?.seq;

  useEffect(() => {
    if (!selected || !fromMap) return;
    ref.current?.scrollIntoView({
      block: "center",
      behavior: reduced ? "auto" : "smooth",
    });
  }, [selected, fromMap, seq, reduced]);

  return (
    <div
      ref={ref}
      data-card-id={id}
      aria-current={selected ? "true" : undefined}
      className={className || undefined}
    >
      {children}
    </div>
  );
}

/** Card button that selects the project on the map. */
export function ShowOnMapButton({
  id,
  title,
  className = "",
}: {
  id: string;
  title: string;
  className?: string;
}) {
  const { select } = useProjectSelection();
  return (
    <button
      type="button"
      onClick={() => select(id, "list")}
      className={className || undefined}
    >
      <span>
        Show <span className="sr-only">{title} </span>on map
      </span>
    </button>
  );
}
