// Local adapters for variant C. Shared content is frozen; anything that differs from the locked
// spec lives here, with the core fix the integrator needs listed in the hand-off notes.
import { industryBySlug, industries, solutionBySlug } from "../../content";
import type { Industry, RoiPreset } from "../../content";

/** Locked construction preset (oracle/contract.md section 4.2): 4 people, 12 h, 50% share.  */
const PRESET_OVERRIDES: Partial<Record<string, RoiPreset>> = {
  construction: { people: 4, hours: 12, share: 50 },
};
export const presetFor = (i: Industry): RoiPreset => PRESET_OVERRIDES[i.slug] ?? i.roiPreset;

/** Short noun for "A {noun} team like this..." */
export const teamNoun: Record<string, string> = {
  construction: "contracting",
  "professional-services": "professional services",
  "back-office": "back-office",
  other: "",
};

export const pickIndustry = (slug: string | null | undefined): Industry | null => (slug ? industryBySlug(slug) ?? null : null);
export const heroSrc = (slug: string | null | undefined): string => `${import.meta.env.BASE_URL}c/hero-${slug && industryBySlug(slug) ? slug : "neutral"}.svg`;
export const heroAlt: Record<string, string> = {
  neutral: "Line drawing of three linked process cards, one with a check mark",
  construction: "Line drawing of a crane beside a building frame and a site gate",
  "professional-services": "Line drawing of two overlapping documents with a check mark",
  "back-office": "Line drawing of a filing tray and an invoice with an approval stamp",
  other: "Line drawing of four connected process steps",
};

/** Time sink i links to the industry's i-th recommended solution (falls back to the last one). */
export function sinkSolution(i: Industry, index: number) {
  const slug = i.recommendedSolutions[Math.min(index, i.recommendedSolutions.length - 1)];
  return solutionBySlug(slug)!;
}
export { industries };

export const firstSentence = (s: string): string => (s.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? s);

/** Per-industry wording for headings that embed the industry name. "other" gets generic copy. */
const GENERIC_WORDING = { sinksIn: "a small team", faqAsker: "small teams", readingFor: "your team" };
export const wording = (i: Industry) =>
  i.slug === "other"
    ? GENERIC_WORDING
    : { sinksIn: i.name.toLowerCase(), faqAsker: i.name.toLowerCase(), readingFor: i.name.toLowerCase() };

/** Problem-first grouping for /solutions (variant-c spec), one solution per problem. */
export const solutionProblems: Record<string, { problem: string; blurb: string }> = {
  "intake-triage": { problem: "Too many requests", blurb: "Email, forms and chat arrive faster than a person can sort them." },
  "document-intelligence": { problem: "Too many documents", blurb: "Invoices, contracts and forms get retyped by hand." },
  "knowledge-assistant": { problem: "Can't find answers", blurb: "The answer exists somewhere in documents, tickets and chat." },
  "ops-dashboards": { problem: "No single view", blurb: "Pipeline, estimates, projects and risk live in different places." },
  "research-digests": { problem: "Too much to watch", blurb: "Someone has to keep up with the sources, every day." },
  "build-handover": { problem: "Need it built properly", blurb: "A prototype is not a system you can own and run." },
};

/** "Topics to raise with them": generic topics, no project names. */
export const askAbout: Record<string, string[]> = {
  dante: ["Scoping a first process", "Engineering standards"],
  anwar: ["Partnerships and outreach", "Engineering playbooks"],
  fanuel: ["Agents and tooling", "Triage agents"],
};

/** Buyer-facing wording for shared copy that still carries engineering jargon (shared content is read-only). */
export const clean = (s: string): string =>
  s.replace(/calibrated abstention/gi, "honest “I’m not sure” answers").replace(/deterministic demo/gi, "worked example");
