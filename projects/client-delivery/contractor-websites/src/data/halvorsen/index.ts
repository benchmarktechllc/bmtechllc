// Typed placeholders for halvorsen seed data (docs/SPEC.md section 7.1). Content arrives in its slice.
import type { Project, Testimonial } from "@/lib/types";
import projectsJson from "./projects.json";
import testimonialsJson from "./testimonials.json";

export const projects: Project[] = projectsJson;
export const testimonials: Testimonial[] = testimonialsJson;
