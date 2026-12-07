import type { MethodStep } from "../../core/content/schema";

export const methodSteps: MethodStep[] = [
  {
    id: "discover",
    order: 1,
    name: "Discover",
    summary: "Understand the work, the people and the constraints before proposing anything.",
    deliverables: ["Process map", "Opportunity list"],
  },
  {
    id: "assess",
    order: 2,
    name: "Assess",
    summary: "Check data, systems and governance readiness and rank the opportunities.",
    deliverables: ["Readiness summary", "Ranked shortlist"],
  },
  {
    id: "design",
    order: 3,
    name: "Design",
    summary: "Define the agent behaviour, guardrails and where people stay in the loop.",
    deliverables: ["Agent design", "Review and escalation rules"],
  },
  {
    id: "pilot",
    order: 4,
    name: "Pilot",
    summary: "Run a small, supervised pilot and learn from real use.",
    deliverables: ["Working pilot", "Feedback log"],
  },
  {
    id: "scale",
    order: 5,
    name: "Scale",
    summary: "Extend what worked, train the team and set up ongoing monitoring.",
    deliverables: ["Rollout plan", "Monitoring routine"],
  },
];
