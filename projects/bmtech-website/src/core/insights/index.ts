import type { Article, Tag } from "../content/schema";

export interface InsightsFilter {
  query: string;
  tagId: string | null;
}

export const MAX_QUERY_LENGTH = 100;

/** Trims, collapses whitespace, lowercases and cuts to MAX_QUERY_LENGTH. */
export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase().slice(0, MAX_QUERY_LENGTH).trim();
}

/**
 * Pure search. Every term must appear (AND) in the title, summary, body or tag names.
 * Plain substring matching only: the query is never used as a pattern. Keeps content order.
 */
export function searchArticles(
  articles: readonly Article[],
  tags: readonly Tag[],
  filter: InsightsFilter,
): Article[] {
  const terms = normalizeQuery(filter.query).split(" ").filter(Boolean);
  return articles.filter((a) => {
    if (filter.tagId !== null && !a.tagIds.includes(filter.tagId)) return false;
    if (terms.length === 0) return true;
    const tagNames = tags.filter((t) => a.tagIds.includes(t.id)).map((t) => t.name);
    const haystack = [a.title, a.summary, ...a.body, ...tagNames].join("\n").toLowerCase();
    return terms.every((t) => haystack.includes(t));
  });
}

/** Reads the filter from URL params; unknown tags become null and q is normalized. */
export function parseInsightsFilter(
  params: URLSearchParams,
  tagIds: readonly string[],
): InsightsFilter {
  const tag = params.get("tag");
  return {
    query: normalizeQuery(params.get("q") ?? ""),
    tagId: tag !== null && tagIds.includes(tag) ? tag : null,
  };
}

/** Query string (with leading "?") or "" when no filter is set. */
export function insightsFilterQuery(filter: InsightsFilter): string {
  const p = new URLSearchParams();
  if (filter.query) p.set("q", filter.query);
  if (filter.tagId) p.set("tag", filter.tagId);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function articleCountLabel(n: number): string {
  return `${n} ${n === 1 ? "article" : "articles"} shown`;
}

/** A query made safe to echo back in a message: markup and assignment characters are dropped. */
export function displayQuery(query: string): string {
  return query
    .replace(/[<>"=()&]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Decides what the search box should show when the URL's `q` changes. Returns the new text, or null
 * to keep what the user typed. A value this component wrote itself (`written`) is never a reason to
 * overwrite the box, because the user may have typed further while the URL caught up.
 */
export function resolveTextOnUrlChange(
  text: string,
  urlQuery: string,
  written: string | null,
): string | null {
  if (urlQuery === written) return null;
  return normalizeQuery(text) === urlQuery ? null : urlQuery;
}
