// Typed placeholders for brightframe seed data (docs/SPEC.md section 7.1). Content arrives in its slice.
import type {
  Availability,
  LeadInput,
  OutboxMsg,
  Testimonial,
} from "@/lib/types";
import testimonialsJson from "./testimonials.json";
import availabilityJson from "./availability.json";
import leadExamplesJson from "./lead-examples.json";
import outboxJson from "./outbox.json";

export const testimonials: Testimonial[] = testimonialsJson;
export const availability: Availability = availabilityJson;
export const leadExamples: LeadInput[] = leadExamplesJson;
export const outbox: OutboxMsg[] = outboxJson;
