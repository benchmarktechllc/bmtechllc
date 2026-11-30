// Typed placeholders for marrow seed data (docs/SPEC.md section 7.1). Content arrives in its slice.
import type {
  Availability,
  EstimateRates,
  Project,
  Testimonial,
} from "@/lib/types";
import projectsJson from "./projects.json";
import testimonialsJson from "./testimonials.json";
import availabilityJson from "./availability.json";
import estimateRatesJson from "./estimate-rates.json";

export const projects: Project[] = projectsJson;
export const testimonials: Testimonial[] = testimonialsJson;
export const availability: Availability = availabilityJson;
export const estimateRates: EstimateRates = estimateRatesJson;
