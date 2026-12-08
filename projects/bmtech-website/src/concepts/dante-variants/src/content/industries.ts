import type { DemoId, IndustrySlug, RoiPreset, SolutionSlug } from "./types";

export interface Industry {
  slug: IndustrySlug;
  name: string;
  /** Optional public path of an industry photo. Unused for now. */
  photo?: string;
  /** Common patterns, not client facts. Render with an "Example" label. */
  timeSinks: [string, string, string];
  recommendedSolutions: SolutionSlug[];
  demoPreset: { demo: DemoId; sample: string };
  /** A rough starting point, not a measurement. Render with an "Example" label. */
  roiPreset: RoiPreset;
  insightTags: string[];
  /** Variant C chip personalisation. */
  headline: string;
  /** Variant C sub line under the headline. */
  lede: string;
}

export const industries: Industry[] = [
  {
    slug: "construction",
    name: "Construction and trades",
    timeSinks: ["RFIs and submittals", "Estimating and bids", "Daily reports"],
    recommendedSolutions: ["document-intelligence", "ops-dashboards", "intake-triage"],
    demoPreset: { demo: "extract", sample: "matches-po" },
    roiPreset: { people: 3, hours: 8, share: 50 },
    insightTags: ["industry", "construction"],
    headline: "AI for contractors who are tired of chasing paperwork",
    lede: "Common patterns on contractor back offices: RFIs and submittals, estimates and bids, daily reports.",
  },
  {
    slug: "professional-services",
    name: "Professional services firms",
    timeSinks: ["Inbox and client intake", "Proposals and engagement letters", "Document review and billing prep"],
    recommendedSolutions: ["intake-triage", "knowledge-assistant", "document-intelligence"],
    demoPreset: { demo: "triage", sample: "new-lead" },
    roiPreset: { people: 4, hours: 6, share: 50 },
    insightTags: ["industry"],
    headline: "AI for professional services firms that live in their inbox",
    lede: "Common patterns in firms: inbox and intake triage, proposals, and document review.",
  },
  {
    slug: "back-office",
    name: "Small-business back-office operations",
    timeSinks: ["Invoices and document intake", "Scheduling and reminders", "Weekly and monthly reporting"],
    recommendedSolutions: ["document-intelligence", "intake-triage", "ops-dashboards"],
    demoPreset: { demo: "extract", sample: "mismatch" },
    roiPreset: { people: 3, hours: 7, share: 50 },
    insightTags: ["industry"],
    headline: "AI for small-business back offices buried in invoices and intake",
    lede: "Common patterns in back offices: invoices, intake, scheduling and reporting.",
  },
  {
    slug: "other",
    name: "Something else",
    timeSinks: ["Inbound requests and email", "Documents and invoices", "Weekly or monthly reports"],
    recommendedSolutions: ["intake-triage", "knowledge-assistant"],
    demoPreset: { demo: "ask", sample: "owns" },
    roiPreset: { people: 2, hours: 5, share: 40 },
    insightTags: [],
    headline: "AI for the repeatable work your team does every week",
    lede: "Tell us the process that eats the time. The maths works the same way.",
  },
];

export const industryBySlug = (slug: string): Industry | undefined => industries.find((i) => i.slug === slug);
export const exampleNote = "Example · common patterns, not client facts";
export const roiPresetNote = "Example · a rough starting point, not a measurement";
