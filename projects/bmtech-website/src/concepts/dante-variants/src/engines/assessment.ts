import type { IndustrySlug, SolutionSlug } from "../content/types";

export type QId = "q1" | "q2" | "q3" | "q4" | "q5" | "q6" | "q7" | "q8";
export interface AssessOption { n: number; label: string; points: number; industry?: IndustrySlug; solution?: SolutionSlug }
export interface AssessQuestion { id: QId; text: string; scored: boolean; options: AssessOption[] }

const opts = (rows: [string, number, Partial<AssessOption>?][]): AssessOption[] =>
  rows.map(([label, points, extra], i) => ({ n: i + 1, label, points, ...extra }));

export const questions: AssessQuestion[] = [
  {
    id: "q1", text: "What does your business do?", scored: false,
    options: opts([
      ["Construction and trades", 0, { industry: "construction" }],
      ["Professional services firms", 0, { industry: "professional-services" }],
      ["Small-business back-office operations", 0, { industry: "back-office" }],
      ["Something else", 0, { industry: "other" }],
    ]),
  },
  {
    id: "q2", text: "Which work eats the most time?", scored: false,
    options: opts([
      ["Inbound requests and email", 0, { solution: "intake-triage" }],
      ["Documents and invoices", 0, { solution: "document-intelligence" }],
      ["Reports", 0, { solution: "ops-dashboards" }],
      ["Scheduling", 0, { solution: "intake-triage" }],
      ["Customer support", 0, { solution: "knowledge-assistant" }],
      ["Finding information", 0, { solution: "knowledge-assistant" }],
    ]),
  },
  { id: "q3", text: "How often does it happen?", scored: true, options: opts([["Many times a day", 20], ["About daily", 15], ["Weekly", 8], ["Monthly or less", 2]]) },
  { id: "q4", text: "Could someone write down the steps?", scored: true, options: opts([["Already documented", 20], ["Yes, it's in someone's head", 12], ["Every case is different", 4]]) },
  { id: "q5", text: "Where does the information live?", scored: true, options: opts([["One system with export or API", 20], ["A few systems", 12], ["Mostly PDFs, paper or email", 8], ["Not sure", 4]]) },
  { id: "q6", text: "How much needs human judgement?", scored: true, options: opts([["Mostly rules", 20], ["About half", 12], ["Mostly judgement", 4]]) },
  { id: "q7", text: "Is there a named owner for exceptions?", scored: true, options: opts([["Yes", 10], ["Shared or unclear", 4], ["No", 0]]) },
  { id: "q8", text: "When would you want this working?", scored: true, options: opts([["This quarter", 10], ["Within 6 months", 6], ["Just exploring", 2]]) },
];

export const QIDS: QId[] = questions.map((q) => q.id);
export const SCORED: QId[] = ["q3", "q4", "q5", "q6", "q7", "q8"];

/** Answers hold the 1-based option number per question. */
export type Answers = Partial<Record<QId, number>>;
export type Band = "ready-to-build" | "ready-for-pilot" | "groundwork-first";
export const bandLabels: Record<Band, string> = {
  "ready-to-build": "Ready to build",
  "ready-for-pilot": "Ready for a pilot",
  "groundwork-first": "Groundwork first",
};
export const bandMeaning: Record<Band, [string, string, string]> = {
  "ready-to-build": [
    "The work is frequent, repeatable and has a clear owner, which is what a first build needs.",
    "Your information is reachable enough that an agent can read it without a long cleanup first.",
    "A teardown can go straight to an agreed result and a fixed price.",
  ],
  "ready-for-pilot": [
    "There is a real process here, but one or two gaps would make a full build risky.",
    "A small pilot on real examples will show the exceptions early and show where to tighten the process.",
    "Naming an owner for exceptions and writing the steps down will raise the fit quickly.",
  ],
  "groundwork-first": [
    "Right now the work is too occasional, too variable or too scattered for an agent to do reliably.",
    "Writing down the steps and picking one system of record will help with or without AI.",
    "Come back after a teardown of one process, and we can say honestly whether to build.",
  ],
};

export function bandFor(score: number): Band {
  if (score >= 70) return "ready-to-build";
  if (score >= 40) return "ready-for-pilot";
  return "groundwork-first";
}

export function optionOf(qid: QId, n: number | undefined): AssessOption | undefined {
  return questions.find((q) => q.id === qid)?.options.find((o) => o.n === n);
}

export interface AssessmentResult {
  complete: boolean;
  score: number;
  band: Band;
  bandLabel: string;
  meaning: [string, string, string];
  recommended: SolutionSlug | null;
  /** Scheduling answers get the scheduling-assistant flavour of intake-triage. */
  recommendedVariantNote: string | null;
  industry: IndustrySlug | null;
}

export function scoreAssessment(answers: Answers): AssessmentResult {
  let score = 0;
  for (const id of SCORED) score += optionOf(id, answers[id])?.points ?? 0;
  const band = bandFor(score);
  const q2 = optionOf("q2", answers.q2);
  const q1 = optionOf("q1", answers.q1);
  return {
    complete: QIDS.every((id) => optionOf(id, answers[id])),
    score,
    band,
    bandLabel: bandLabels[band],
    meaning: bandMeaning[band],
    recommended: q2?.solution ?? null,
    recommendedVariantNote: answers.q2 === 4 ? "Scheduling assistant variant" : null,
    industry: q1?.industry ?? null,
  };
}

export const SESSION_KEY = "bmt_assessment";
