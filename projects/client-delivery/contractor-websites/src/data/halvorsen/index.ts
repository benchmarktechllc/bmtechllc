// Typed, validated-at-load seed data for halvorsen (docs/SPEC.md section 7.1).
import { parseTestimonials } from "@/lib/parse";
import {
  parseCaseStudies,
  parseFormOptions,
  parseHalvorsenProjects,
  parseHome,
  parseTaxonomy,
} from "@/lib/parse-halvorsen";
import type {
  CaseStudy,
  HalvorsenFormOptions,
  HalvorsenHome,
  HalvorsenTaxonomy,
  Project,
  Testimonial,
} from "@/lib/types";
import projectsJson from "./projects.json";
import testimonialsJson from "./testimonials.json";
import taxonomyJson from "./taxonomy.json";
import homeJson from "./home.json";
import caseStudiesJson from "./case-studies.json";
import formsJson from "./forms.json";

export const projects: Project[] = parseHalvorsenProjects(projectsJson);
export const testimonials: Testimonial[] = parseTestimonials(testimonialsJson);
export const taxonomy: HalvorsenTaxonomy = parseTaxonomy(taxonomyJson);
export const home: HalvorsenHome = parseHome(homeJson, projects);
export const caseStudies: CaseStudy[] = parseCaseStudies(
  caseStudiesJson,
  projects,
);
export const formOptions: HalvorsenFormOptions = parseFormOptions(formsJson);

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return caseStudies.find((c) => c.slug === slug);
}

export function caseStudySlugs(): string[] {
  return caseStudies.map((c) => c.slug);
}

export function caseStudyForProject(id: string): CaseStudy | undefined {
  return caseStudies.find((c) => c.projectId === id);
}
