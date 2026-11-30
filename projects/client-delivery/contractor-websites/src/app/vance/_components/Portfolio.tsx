import { Suspense } from "react";
import {
  FilterableGrid,
  FilterClearButton,
  FilterControls,
  FilterCount,
  FilterEmpty,
  FilterItem,
  FilterResults,
} from "@/components/shared/FilterableGrid";
import type { FacetSpec } from "@/lib/filter";
import { projects } from "@/data/vance";
import { ProjectCard } from "./ProjectCard";

const FACETS: FacetSpec[] = [
  { key: "category", label: "Category", allLabel: "All categories" },
  { key: "year", label: "Year", allLabel: "All years" },
];

const GRID = "mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3";

export function Portfolio() {
  return (
    <section id="work" aria-labelledby="work-heading" className="scroll-mt-8">
      <h2 id="work-heading" className="font-heading text-4xl">
        Selected work
      </h2>
      <Suspense
        fallback={
          <ul aria-label="Projects" className={GRID}>
            {projects.map((p, index) => (
              <li key={p.id}>
                <ProjectCard project={p} eager={index < 3} />
              </li>
            ))}
          </ul>
        }
      >
        <FilterableGrid items={projects} facets={FACETS} label="Projects">
          <FilterControls className="mt-6" />
          <FilterCount className="mt-4" />
          <FilterResults className={GRID}>
            {projects.map((p, index) => (
              <FilterItem key={p.id} id={p.id}>
                <ProjectCard project={p} eager={index < 3} />
              </FilterItem>
            ))}
          </FilterResults>
          <FilterEmpty>
            <p className="mt-6">No projects match these filters.</p>
            <FilterClearButton className="border-border rounded-theme hover:bg-surface mt-3 min-h-11 border px-4 py-2 text-sm" />
          </FilterEmpty>
        </FilterableGrid>
      </Suspense>
    </section>
  );
}
