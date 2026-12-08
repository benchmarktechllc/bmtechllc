import type { Agent } from "../content/schema";

export interface CatalogFilter {
  functionId: string | null;
  industryId: string | null;
}

/** Pure AND filter; keeps content order and never mutates its input. */
export function filterAgents(agents: readonly Agent[], filter: CatalogFilter): Agent[] {
  return agents.filter(
    (a) =>
      (filter.functionId === null || a.functionId === filter.functionId) &&
      (filter.industryId === null || a.industryIds.includes(filter.industryId)),
  );
}

function pick(value: string | null, valid: readonly string[]): string | null {
  return value !== null && valid.includes(value) ? value : null;
}

/** Reads the filter from URL params; unknown or malformed values become null. */
export function parseCatalogFilter(
  params: URLSearchParams,
  functionIds: readonly string[],
  industryIds: readonly string[],
): CatalogFilter {
  return {
    functionId: pick(params.get("function"), functionIds),
    industryId: pick(params.get("industry"), industryIds),
  };
}

/** Query string (with leading "?") or "" when no filter is set. */
export function catalogFilterQuery(filter: CatalogFilter): string {
  const p = new URLSearchParams();
  if (filter.functionId) p.set("function", filter.functionId);
  if (filter.industryId) p.set("industry", filter.industryId);
  const s = p.toString();
  return s ? `?${s}` : "";
}
