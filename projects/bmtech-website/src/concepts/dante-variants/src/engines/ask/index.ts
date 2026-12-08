import { buildIndex, score, tokenize } from "./bm25";
import { corpus, type Passage } from "./corpus";

export { corpus } from "./corpus";
export type { Passage } from "./corpus";

export const ABSTAIN_TEXT =
  "I can't find that in BMTech's published material. Try asking about our process, security or pricing.";
/** Top BM25 score below this abstains. Tuned against A1-A4 and the unit tests. */
export const ABSTAIN_THRESHOLD = 2.0;
export const MAX_ASK_CHARS = 300;

export const askChips = [
  "Who owns the system after handover?",
  "Is my data used to train models?",
  "How much does it cost?",
  "What's your favorite pizza?",
] as const;

export interface Citation { passageId: string; source: string; title: string; anchor: string }
export interface AskAnswer {
  abstained: boolean;
  answer: string;
  citations: Citation[];
  topScore: number;
}

const index = buildIndex(
  corpus.map((p) => ({ id: p.id, tokens: [...tokenize(p.title), ...tokenize(p.title), ...tokenize(p.text)] })),
);
const byId = new Map(corpus.map((p) => [p.id, p]));

function sentences(text: string): string[] {
  return text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
}

/** Lead sentence plus the one other sentence that overlaps the question most. */
export function keySentences(p: Passage, queryTokens: string[]): string {
  const ss = sentences(p.text);
  if (ss.length <= 1) return ss[0] ?? p.text;
  if (ss[0].length < 20) return `${ss[0]} ${ss[1]}`; // a bare "You do." needs its follow-up
  const q = new Set(queryTokens);
  let best = -1, bestN = 0;
  for (let i = 1; i < ss.length; i++) {
    const n = tokenize(ss[i]).filter((t) => q.has(t)).length;
    if (n > bestN) { best = i; bestN = n; }
  }
  return best > 0 ? `${ss[0]} ${ss[best]}` : ss[0];
}

export function ask(question: string): AskAnswer {
  const qt = tokenize(question.slice(0, MAX_ASK_CHARS));
  const ranked = qt.length ? score(index, qt) : [];
  const top = ranked[0];
  if (!top || top.score < ABSTAIN_THRESHOLD) {
    return { abstained: true, answer: ABSTAIN_TEXT, citations: [], topScore: top?.score ?? 0 };
  }
  const p = byId.get(top.id)!;
  const cites = [p];
  const second = ranked[1];
  if (second && second.score >= top.score * 0.75 && second.score >= ABSTAIN_THRESHOLD) cites.push(byId.get(second.id)!);
  return {
    abstained: false,
    answer: keySentences(p, qt),
    citations: cites.map((c) => ({ passageId: c.id, source: c.source, title: c.title, anchor: c.anchor })),
    topScore: top.score,
  };
}
