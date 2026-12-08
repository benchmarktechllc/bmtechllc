import type { Agent, AssessmentQuestion, Band, Dimension } from "../content/schema";
import { err, ok, type Result } from "../result";

export type { AssessmentQuestion, Dimension };

export const DIMENSIONS: readonly Dimension[] = ["process", "data", "systems", "team", "risk"];

export interface DimensionScore {
  id: Dimension;
  score: number;
  max: number;
}

export interface AssessmentResult {
  score: number;
  band: Band;
  dimensions: DimensionScore[];
  /** The two lowest dimensions, lowest first; ties broken by dimension order. */
  lowest: Dimension[];
  suggestedAgentIds: string[];
}

export interface AssessmentErrors {
  missing: string[];
  invalid: string[];
}

export function bandFor(score: number): Band {
  if (score >= 70) return "Ready";
  if (score >= 40) return "Emerging";
  return "Foundations";
}

/** First `n` agents (catalog order) whose readiness bands include `band`. */
export function pickAgents(agents: readonly Agent[], band: Band, n = 3): Agent[] {
  return agents.filter((a) => a.readinessBands.includes(band)).slice(0, n);
}

export function scoreAssessment(
  questions: readonly AssessmentQuestion[],
  answers: Readonly<Record<string, number | undefined>>,
  agents: readonly Agent[],
): Result<AssessmentResult, AssessmentErrors> {
  if (questions.length !== 10) throw new Error("Assessment needs exactly 10 questions.");
  for (const d of DIMENSIONS) {
    if (questions.filter((q) => q.dimension === d).length !== 2) {
      throw new Error(`Assessment needs exactly 2 questions for dimension "${d}".`);
    }
  }

  const missing: string[] = [];
  const invalid: string[] = [];
  for (const q of questions) {
    const a = answers[q.id];
    if (a === undefined) missing.push(q.id);
    else if (typeof a !== "number" || !Number.isInteger(a) || a < 0 || a > 3) invalid.push(q.id);
  }
  if (missing.length > 0 || invalid.length > 0) return err({ missing, invalid });

  const dimensions: DimensionScore[] = DIMENSIONS.map((id) => ({
    id,
    score: questions
      .filter((q) => q.dimension === id)
      .reduce((sum, q) => sum + (answers[q.id] ?? 0), 0),
    max: 6,
  }));
  const sum = dimensions.reduce((s, d) => s + d.score, 0);
  const score = Math.round((sum / 30) * 100);
  const band = bandFor(score);
  const lowest = dimensions
    .map((d, i) => ({ d, i }))
    .sort((a, b) => a.d.score - b.d.score || a.i - b.i)
    .slice(0, 2)
    .map((x) => x.d.id);
  return ok({
    score,
    band,
    dimensions,
    lowest,
    suggestedAgentIds: pickAgents(agents, band).map((a) => a.id),
  });
}
