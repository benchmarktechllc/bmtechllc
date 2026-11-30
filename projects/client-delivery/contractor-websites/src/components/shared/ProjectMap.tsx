"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { TILE_WATCHDOG_MS, tileStatus, type TileStatus } from "@/lib/map";
import type { Project } from "@/lib/types";
import type { TileEvent } from "./ProjectMapLeaflet";

const ProjectMapLeaflet = dynamic(() => import("./ProjectMapLeaflet"), {
  ssr: false,
  loading: () => (
    <div className="bg-surface h-full w-full" aria-hidden="true" />
  ),
});

export interface ProjectMapProps {
  /** Projects to pin: pass the already-filtered list. */
  projects: Project[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  label?: string;
  className?: string;
  /** Changes when the selection came from the list and the map should pan to it and show itself. */
  revealKey?: number | null;
}

/**
 * Interactive map with a list fallback. If map tiles fail to load, the map is
 * replaced by a notice and a list of the same projects.
 */
export function ProjectMap({
  projects,
  selectedId,
  onSelect,
  label = "Project map",
  className = "",
  revealKey = null,
}: ProjectMapProps) {
  const reducedMotion = usePrefersReducedMotion();
  const regionRef = useRef<HTMLElement>(null);
  const counts = useRef({ loads: 0, errors: 0 });
  const [status, setStatus] = useState<TileStatus>("loading");

  const evaluate = useCallback((elapsedMs: number) => {
    const next = tileStatus({ ...counts.current, elapsedMs });
    setStatus((prev) => (prev === "failed" ? prev : next));
  }, []);

  const onTile = useCallback(
    (kind: TileEvent) => {
      if (kind === "load") counts.current.loads += 1;
      else counts.current.errors += 1;
      evaluate(0);
    },
    [evaluate],
  );

  useEffect(() => {
    const id = window.setTimeout(
      () => evaluate(TILE_WATCHDOG_MS),
      TILE_WATCHDOG_MS,
    );
    return () => window.clearTimeout(id);
  }, [evaluate]);

  useEffect(() => {
    if (revealKey == null) return;
    regionRef.current?.scrollIntoView({
      block: "nearest",
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [revealKey, reducedMotion]);

  const failed = status === "failed";
  return (
    <section
      ref={regionRef}
      aria-label={label}
      className={`border-border relative isolate overflow-hidden border ${className}`.trim()}
    >
      {failed ? (
        <div className="bg-surface flex h-full flex-col gap-3 overflow-y-auto p-4">
          <p className="font-heading text-lg">Map tiles couldn&apos;t load</p>
          <p className="text-muted text-sm">
            Choose a project from this list to find its card.
          </p>
          <ul aria-label="Project locations" className="flex flex-col gap-2">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={p.id === selectedId}
                  onClick={() => onSelect(p.id)}
                  className="border-border hover:bg-bg aria-pressed:border-accent flex min-h-11 w-full flex-col items-start justify-center border px-3 py-2 text-left"
                >
                  <span>{p.title}</span>
                  <span className="text-muted text-sm">{p.borough}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ProjectMapLeaflet
          projects={projects}
          selectedId={selectedId}
          onSelect={onSelect}
          onTile={onTile}
          reducedMotion={reducedMotion}
          revealKey={revealKey}
        />
      )}
    </section>
  );
}
