// Small BM25 index. Deterministic, no dependencies.
const STOP = new Set(
  "a an the and or but if of to in on at by for with from as is are was were be been being do does did doing it its this that these those i you your yours we our us they them their he she his her me my what whats which who whom how when where why can could should would will shall may might must not no yes so than then there here about into over under up down out off any some all each other such own same too very just also have has had having get got".split(" "),
);

/** Light stemmer: lower-case, strip common English suffixes. */
export function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("es") && /(?:ss|sh|ch|x|z)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  if (w.length > 5 && w.endsWith("ed")) return w.slice(0, -2);
  return w;
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().replace(/[’']/g, "").match(/[a-z0-9]+/g) ?? []).filter((t) => !STOP.has(t)).map(stem);
}

export interface Bm25Doc { id: string; tokens: string[] }
export interface Bm25Index {
  docs: Bm25Doc[];
  avgLen: number;
  df: Map<string, number>;
}

export function buildIndex(docs: Bm25Doc[]): Bm25Index {
  const df = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d.tokens)) df.set(t, (df.get(t) ?? 0) + 1);
  const avgLen = docs.reduce((n, d) => n + d.tokens.length, 0) / Math.max(1, docs.length);
  return { docs, avgLen, df };
}

export function score(index: Bm25Index, queryTokens: string[], k1 = 1.4, b = 0.75): { id: string; score: number }[] {
  const N = index.docs.length;
  const q = [...new Set(queryTokens)];
  return index.docs
    .map((d) => {
      const tf = new Map<string, number>();
      for (const t of d.tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      let s = 0;
      for (const t of q) {
        const f = tf.get(t);
        if (!f) continue;
        const n = index.df.get(t) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.tokens.length) / index.avgLen)));
      }
      return { id: d.id, score: s };
    })
    .sort((a, b2) => b2.score - a.score || (a.id < b2.id ? -1 : 1));
}
