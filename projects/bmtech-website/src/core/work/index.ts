import type { Article, CaseStudy, Tag } from "../content/schema";

/** Case studies that reference the agent, in content order. Never mutates its input. */
export function caseStudiesForAgent(
  caseStudies: readonly CaseStudy[],
  agentId: string,
): CaseStudy[] {
  return caseStudies.filter((c) => c.agentIds.includes(agentId));
}

/** Tag ids that mark an article as technical-authority reading. */
export const AUTHORITY_TAG_IDS = ["engineering", "governance"] as const;

/**
 * Articles carrying any authority tag, in content order. Throws if an authority tag id is not in
 * `tags`, so renaming a tag fails the build instead of silently emptying the list.
 */
export function authorityArticles(
  articles: readonly Article[],
  tags: readonly Tag[],
  tagIds: readonly string[] = AUTHORITY_TAG_IDS,
): Article[] {
  const known = new Set(tags.map((t) => t.id));
  for (const id of tagIds) {
    if (!known.has(id)) throw new Error(`Unknown authority tag id: ${id}`);
  }
  return articles.filter((a) => a.tagIds.some((id) => tagIds.includes(id)));
}
