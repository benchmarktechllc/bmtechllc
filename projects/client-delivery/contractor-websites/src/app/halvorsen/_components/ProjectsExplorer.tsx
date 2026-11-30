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
import {
  ProjectSelectionProvider,
  SelectionTarget,
  ShowOnMapButton,
} from "@/components/shared/ProjectSelection";
import type { FacetSpec } from "@/lib/filter";
import type { CaseStudy } from "@/lib/types";
import { caseStudyForProject, projects } from "@/data/halvorsen";
import { MapPanel } from "./MapPanel";
import { ProjectCard } from "./ProjectCard";

const FACETS: FacetSpec[] = [
  { key: "sector", label: "Sector", allLabel: "All sectors" },
  { key: "borough", label: "Borough", allLabel: "All boroughs" },
  { key: "year", label: "Year", allLabel: "All years" },
  { key: "valueBand", label: "Value band", allLabel: "All value bands" },
];

const LIST = "flex flex-col gap-4";
const href = (s: CaseStudy | undefined) =>
  s ? `/halvorsen/case-studies/${s.slug}` : undefined;

export function ProjectsExplorer() {
  return (
    <Suspense
      fallback={
        <ul aria-label="Projects" className={`mt-8 ${LIST}`}>
          {projects.map((p) => (
            <li key={p.id}>
              <ProjectCard
                project={p}
                caseStudyHref={href(caseStudyForProject(p.id))}
              />
            </li>
          ))}
        </ul>
      }
    >
      <FilterableGrid items={projects} facets={FACETS} label="Projects">
        <ProjectSelectionProvider>
          <FilterControls className="mt-6" />
          <FilterCount className="mt-4" />
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-start">
            <div className="lg:col-start-1 lg:row-start-1">
              <FilterResults className={LIST}>
                {projects.map((p) => (
                  <FilterItem key={p.id} id={p.id}>
                    <SelectionTarget
                      id={p.id}
                      className="aria-[current=true]:outline-accent scroll-mt-4 aria-[current=true]:outline-4"
                    >
                      <ProjectCard
                        project={p}
                        caseStudyHref={href(caseStudyForProject(p.id))}
                      >
                        <ShowOnMapButton
                          id={p.id}
                          title={p.title}
                          className="inline-flex min-h-11 items-center underline underline-offset-4"
                        />
                      </ProjectCard>
                    </SelectionTarget>
                  </FilterItem>
                ))}
              </FilterResults>
              <FilterEmpty>
                <p>No projects match these filters.</p>
                <FilterClearButton className="border-border hover:bg-surface mt-3 min-h-11 border px-4 py-2 text-sm" />
              </FilterEmpty>
            </div>
            <div className="order-first lg:sticky lg:top-4 lg:order-none lg:col-start-2 lg:row-start-1">
              <MapPanel />
            </div>
          </div>
        </ProjectSelectionProvider>
      </FilterableGrid>
    </Suspense>
  );
}
