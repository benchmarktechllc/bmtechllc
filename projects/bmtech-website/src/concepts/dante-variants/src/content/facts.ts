import { insights } from "./insights";

// Company facts that are safe to publish. Anything unconfirmed lives in placeholders.ts, not here.
// No prices, fees, rates, costs of BMTech work, client names, logos, quotes or results.
export const company = {
  /** Short name, used everywhere. */
  name: "BMTech",
  /** Long name, footer only. */
  longName: "Benchmark Technologies",
  orgSlug: "benchmarktechllc",
  location: "New York, NY",
  founded: 2026,
  /** The partners' own wording of the business purpose. */
  description: "AI workflow assessment and automation implementation services.",
  tagline: "We fix repetitive operational work, one process at a time.",
  blurb:
    "BMTech fixes repetitive operational work, one process at a time. Your team gets the finished system and the notes to run it.",
  /** Time zone used by the built-in scheduler. */
  timeZone: "America/New_York",
  timeZoneLabel: "ET",
} as const;

/** Offer shape: assessment first, then a proposal; or teardown, one agreed number, build, handover. */
export const offer = {
  assessment: [
    { id: "assessment", title: "AI-readiness assessment", summary: "A structured look at one process and whether it is ready to automate." },
    { id: "proposal", title: "Implementation proposal", summary: "The findings turn into a written proposal for what to build." },
  ],
  teardown: [
    { id: "teardown", title: "Teardown", summary: "A working session with the person who runs the process, and a written write-up you keep either way." },
    { id: "number", title: "One agreed number", summary: "A baseline, a target and a test method, in writing." },
    { id: "build", title: "Build", summary: "A working system on your examples, in accounts you control." },
    { id: "handover", title: "Handover", summary: "Credentials, docs, prompts and training. You own the system." },
  ],
} as const;

export const principles = [
  "Start with one process.",
  "Agree one number before building.",
  "You own the system.",
  "Your data stays out of model training.",
  "A person approves anything irreversible.",
] as const;

/** Verifiable figures only. Project figures and business-impact metrics are placeholders (PH-17). */
export const verifiedFacts = {
  portalPages: insights.length,
} as const;

export const demoLabel = "Simulated in your browser · deterministic demo · nothing leaves this page";
export const assessmentLabel =
  "Scored by rules in your browser. A BMTech engineer reviews every submitted assessment.";
