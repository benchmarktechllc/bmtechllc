import type { DemoId, SolutionSlug } from "./types";

export interface Solution {
  slug: SolutionSlug;
  name: string;
  summary: string;
  demo: DemoId | null;
  /** Route (inside a variant) the "try it" link opens. */
  demoRoute: string | null;
  proof: { label: string; placeholder: "PH-16" };
  /** Own wording for "the problem it addresses" / "what the agent does" where the proof build is about something else. */
  problem?: string;
  how?: string;
}

export const solutions: Solution[] = [
  {
    slug: "intake-triage",
    name: "Intake and triage agents",
    summary:
      "Read inbound email, forms and chat. Classify, extract, route, draft the reply. A person approves anything irreversible.",
    demo: "triage",
    demoRoute: "/lab",
    proof: { label: "Project to be added", placeholder: "PH-16" },
  },
  {
    slug: "knowledge-assistant",
    name: "Grounded knowledge assistants",
    summary:
      'Answer questions from your documents, tickets and meetings with citations, and say "I don\'t know" when the evidence is thin.',
    demo: "ask",
    demoRoute: "/lab",
    proof: { label: "Project to be added", placeholder: "PH-16" },
  },
  {
    slug: "document-intelligence",
    name: "Document extraction and matching",
    summary:
      "Pull fields from invoices, contracts and forms, match them against POs or policy, and queue exceptions.",
    problem:
      "Invoices, orders, delivery notes and claim files arrive in different shapes. Someone has to read each one, retype the same few fields and check them against the order or policy before anything is posted.",
    how: "The agent sorts each incoming document, reads the line items and totals, matches them to the order or policy, and queues anything that does not match for a person.",
    demo: "extract",
    demoRoute: "/lab",
    proof: { label: "Project to be added", placeholder: "PH-16" },
  },
  {
    slug: "ops-dashboards",
    name: "AI operations dashboards",
    summary:
      "One view across pipeline, estimates, projects and risk, with AI summaries and next actions.",
    demo: null,
    demoRoute: null,
    proof: { label: "Project to be added", placeholder: "PH-16" },
  },
  {
    slug: "research-digests",
    name: "Research and monitoring agents",
    summary: "Watch sources, summarize and post a daily digest where your team already works.",
    demo: null,
    demoRoute: null,
    proof: { label: "Project to be added", placeholder: "PH-16" },
  },
  {
    slug: "build-handover",
    name: "AI build and handover",
    summary:
      "Production engineering: tests, gates, deployment, docs and training, and you own it all.",
    problem:
      "A prototype that works on a laptop is not a system you can run. Without tests, a safe way to release changes, written documentation and someone trained to use it, the build depends on the person who made it.",
    how: "We build it to production standard: automated tests and release checks, deployment into accounts you control, written documentation and a training session for your team. At handover you own the system and everything needed to run it.",
    demo: "mapper",
    demoRoute: "/lab",
    proof: { label: "Project to be added", placeholder: "PH-16" },
  },
];

export const solutionBySlug = (slug: string): Solution | undefined => solutions.find((s) => s.slug === slug);
