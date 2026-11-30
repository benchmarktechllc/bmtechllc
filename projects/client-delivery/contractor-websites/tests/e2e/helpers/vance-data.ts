import { readFileSync } from "node:fs";
import path from "node:path";

// Read lazily (inside tests) so a missing seed file fails one test, not the whole run.
const dir = path.resolve(process.cwd(), "src/data/vance");

function load<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(dir, file), "utf8")) as T;
}

export interface VanceProject {
  id: string;
  title: string;
  summary: string;
}

export interface VanceTestimonial {
  id: string;
  author: string;
  quote: string;
}

export interface VanceProfile {
  hero: {
    eyebrow: string;
    headline: string[];
    stats: { value: string; label: string }[];
  };
  bio: string[];
  timeline: { year: number; title: string; detail: string }[];
  certifications: { id: string; name: string; issuer: string; year: number }[];
}

export const loadProjects = (): VanceProject[] => load("projects.json");
export const loadTestimonials = (): VanceTestimonial[] =>
  load("testimonials.json");
export const loadProfile = (): VanceProfile => load("profile.json");
