// Typed placeholders for vance seed data (docs/SPEC.md section 7.1). Content arrives in its slice.
import type { Availability, Project, Testimonial } from "@/lib/types";
import projectsJson from "./projects.json";
import testimonialsJson from "./testimonials.json";
import availabilityJson from "./availability.json";

export const projects: Project[] = projectsJson;
export const testimonials: Testimonial[] = testimonialsJson;
export const availability: Availability = availabilityJson;
