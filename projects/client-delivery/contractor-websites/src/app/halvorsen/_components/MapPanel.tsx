"use client";

import { useFilteredItems } from "@/components/shared/FilterableGrid";
import { ProjectMap } from "@/components/shared/ProjectMap";
import { useProjectSelection } from "@/components/shared/ProjectSelection";

export function MapPanel() {
  const projects = useFilteredItems();
  const { selectedId, origin, seq, select } = useProjectSelection();
  return (
    <ProjectMap
      projects={projects}
      selectedId={selectedId}
      onSelect={(id) => select(id, "map")}
      revealKey={origin === "list" ? seq : null}
      className="h-72 sm:h-96 lg:h-[calc(100svh-2rem)]"
    />
  );
}
