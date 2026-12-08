import type { AssessmentQuestion, Dimension } from "../../core/content/schema";

export const assessmentQuestions: AssessmentQuestion[] = [
  {
    id: "process-1",
    dimension: "process",
    prompt: "How well documented are the steps of the work you want to improve?",
    options: [
      "Not documented",
      "Some notes exist",
      "Mostly documented",
      "Fully documented and current",
    ],
  },
  {
    id: "process-2",
    dimension: "process",
    prompt: "How consistently do people follow the same steps?",
    options: [
      "Everyone does it their own way",
      "Loosely similar",
      "Mostly consistent",
      "Followed the same way each time",
    ],
  },
  {
    id: "data-1",
    dimension: "data",
    prompt: "How easy is it to find the information the work depends on?",
    options: [
      "Scattered across personal files",
      "Spread over several places",
      "Mostly in shared locations",
      "In one well-organised place",
    ],
  },
  {
    id: "data-2",
    dimension: "data",
    prompt: "How accurate and up to date is that information?",
    options: [
      "Often wrong or stale",
      "Sometimes reliable",
      "Usually reliable",
      "Checked and kept current",
    ],
  },
  {
    id: "systems-1",
    dimension: "systems",
    prompt: "How well do your everyday tools share information with each other?",
    options: [
      "Not at all, mostly manual copying",
      "A few simple links",
      "Several tools connected",
      "Connected through reliable interfaces",
    ],
  },
  {
    id: "systems-2",
    dimension: "systems",
    prompt: "Could a new tool be given access to the systems it would need?",
    options: [
      "No access options",
      "Only with major effort",
      "With some setup",
      "Yes, with standard access controls",
    ],
  },
  {
    id: "team-1",
    dimension: "team",
    prompt: "How much appetite does the team have for changing how this work is done?",
    options: ["Strong resistance", "Cautious", "Open to trying", "Eager to start"],
  },
  {
    id: "team-2",
    dimension: "team",
    prompt: "Is there a senior sponsor and a named owner for the change?",
    options: [
      "Neither",
      "A sponsor but no owner",
      "An owner but little sponsorship",
      "Both are in place",
    ],
  },
  {
    id: "risk-1",
    dimension: "risk",
    prompt: "Are there clear rules for what automated tools may and may not do?",
    options: [
      "No rules",
      "Informal guidance",
      "Written rules, rarely applied",
      "Written rules, regularly applied",
    ],
  },
  {
    id: "risk-2",
    dimension: "risk",
    prompt: "Can a person review and override automated work before it takes effect?",
    options: [
      "No review step",
      "Occasional spot checks",
      "Review for important items",
      "Review and override built in",
    ],
  },
];

export const dimensionRecommendations: Record<Dimension, string> = {
  process:
    "Write down the current steps and agree one standard way of working before automating anything.",
  data: "Gather the key information into one shared place and assign someone to keep it accurate.",
  systems:
    "Map the tools involved and connect the most-used ones so information stops being copied by hand.",
  team: "Name a sponsor and an owner, and involve the people doing the work early so the change fits them.",
  risk: "Define what automated tools may do, and put a human review step in front of anything important.",
};

export const dimensionLabels: Record<Dimension, string> = {
  process: "Process clarity",
  data: "Data readiness",
  systems: "Systems and integration",
  team: "Team and sponsor readiness",
  risk: "Risk and governance",
};
