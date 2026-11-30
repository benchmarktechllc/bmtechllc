// Typed, validated-at-load seed data for vance (docs/SPEC.md section 7.1).
import {
  parseAvailability,
  parsePhotoCredits,
  parseProjects,
  parseReferences,
  parseTestimonials,
  parseVanceProfile,
} from "@/lib/parse";
import type {
  Availability,
  PhotoCredit,
  Project,
  Reference,
  Testimonial,
  VanceProfile,
} from "@/lib/types";
import projectsJson from "./projects.json";
import testimonialsJson from "./testimonials.json";
import availabilityJson from "./availability.json";
import profileJson from "./profile.json";
import creditsJson from "./credits.json";
import referencesJson from "./references.json";

export const projects: Project[] = parseProjects(projectsJson, "vance");
export const testimonials: Testimonial[] = parseTestimonials(testimonialsJson);
export const availability: Availability = parseAvailability(availabilityJson);
export const profile: VanceProfile = parseVanceProfile(profileJson);
export const references: Reference[] = parseReferences(referencesJson);
export const photoCredits: PhotoCredit[] = parsePhotoCredits(creditsJson);
