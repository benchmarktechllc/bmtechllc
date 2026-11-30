import { readFileSync } from "node:fs";
import path from "node:path";

// Read lazily (inside tests) so a missing seed file fails one test, not the whole run.
const dir = path.resolve(process.cwd(), "src/data/halvorsen");

function load<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(dir, file), "utf8")) as T;
}

export interface HalvorsenProject {
  id: string;
  title: string;
  slug: string;
  sector: string;
  borough: string;
  year: number;
  valueBand: string;
  summary: string;
}

export interface HalvorsenTestimonial {
  id: string;
  author: string;
  quote: string;
}

export interface HalvorsenHome {
  hero: { eyebrow: string; headline: string[]; subhead: string };
  stats: { value: string; label: string }[];
  services: { id: string; title: string; summary: string }[];
  featuredProjectIds: string[];
}

export interface HalvorsenCaseStudy {
  slug: string;
  projectId: string;
  title: string;
  client: string;
  deck: string;
  challenge: string[];
  approach: string[];
  metrics: { value: string; label: string; detail?: string }[];
  gallery: { src: string; alt: string }[];
}

export interface HalvorsenFormOptions {
  deliveryMethods: { value: string; label: string }[];
  trades: { value: string; label: string }[];
  glLimits: { value: string; label: string }[];
  unionStatuses: { value: string; label: string }[];
}

/** Case-study project ids and slugs fixed by the slice plan. */
export const KESTREL = {
  id: "hp-kestrel-point-medical-pavilion",
  slug: "kestrel-point-medical-pavilion",
} as const;
export const MERIDIAN = { slug: "meridian-hall-office-retrofit" } as const;

export const loadProjects = (): HalvorsenProject[] => load("projects.json");
export const loadTestimonials = (): HalvorsenTestimonial[] =>
  load("testimonials.json");
export const loadHome = (): HalvorsenHome => load("home.json");
export const loadCaseStudies = (): HalvorsenCaseStudy[] =>
  load("case-studies.json");
export const loadFormOptions = (): HalvorsenFormOptions => load("forms.json");
