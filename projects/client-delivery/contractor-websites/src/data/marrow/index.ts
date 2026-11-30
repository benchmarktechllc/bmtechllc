// Typed, validated-at-load seed data for marrow (docs/SPEC.md section 7.1).
import { parseAvailability, parseTestimonials } from "../../lib/parse";
import {
  parseBeforeAfterPairs,
  parseEstimateRates,
  parseGallery,
  parseMarrowHome,
} from "../../lib/parse-marrow";
import type {
  Availability,
  BeforeAfterPair,
  EstimateRates,
  GalleryTab,
  MarrowHome,
  Testimonial,
} from "@/lib/types";
import testimonialsJson from "./testimonials.json";
import availabilityJson from "./availability.json";
import estimateRatesJson from "./estimate-rates.json";
import beforeAfterJson from "./beforeafter.json";
import galleryJson from "./gallery.json";
import homeJson from "./home.json";

export const testimonials: Testimonial[] = parseTestimonials(testimonialsJson);
export const availability: Availability = parseAvailability(availabilityJson);
export const estimateRates: EstimateRates =
  parseEstimateRates(estimateRatesJson);
export const beforeAfter: BeforeAfterPair[] =
  parseBeforeAfterPairs(beforeAfterJson);
export const gallery: GalleryTab[] = parseGallery(galleryJson);
export const home: MarrowHome = parseMarrowHome(homeJson);
