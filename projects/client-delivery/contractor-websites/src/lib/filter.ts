import type { Project } from "./types";

export type FacetKey = "category" | "year" | "sector" | "borough" | "valueBand";

/** Plain data only: crosses the server to client boundary. */
export interface FacetSpec {
  key: FacetKey;
  label: string;
  allLabel: string;
}

export type ActiveFilters = Partial<Record<FacetKey, string>>;

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

export function toSlug(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function facetText(p: Project, key: FacetKey): string | undefined {
  const v = p[key];
  return v === undefined ? undefined : String(v);
}

/** Filter value for a project: year as a string, text facets as slugs. */
export function facetValue(p: Project, key: FacetKey): string | undefined {
  const t = facetText(p, key);
  if (t === undefined) return undefined;
  return key === "year" ? t : toSlug(t);
}

export function facetOptions(items: Project[], key: FacetKey): FacetOption[] {
  const map = new Map<string, FacetOption>();
  for (const p of items) {
    const value = facetValue(p, key);
    const label = facetText(p, key);
    if (value === undefined || label === undefined) continue;
    const found = map.get(value);
    if (found) found.count += 1;
    else map.set(value, { value, label, count: 1 });
  }
  const opts = [...map.values()];
  if (key === "year")
    return opts.sort((a, b) => Number(b.value) - Number(a.value));
  if (key === "valueBand")
    return opts.sort((a, b) => bandRank(a.label) - bandRank(b.label));
  return opts.sort((a, b) => a.label.localeCompare(b.label));
}

/** "Under ..." ranks first; otherwise the first number in the label. */
function bandRank(label: string): number {
  if (/^under/i.test(label)) return 0;
  const m = /\d+(?:\.\d+)?/.exec(label);
  return m ? Number(m[0]) : Number.MAX_SAFE_INTEGER;
}

export function parseActiveFilters(
  p: URLSearchParams,
  facets: readonly FacetSpec[],
  items: Project[],
): ActiveFilters {
  const active: ActiveFilters = {};
  for (const f of facets) {
    const v = p.get(f.key);
    if (v && facetOptions(items, f.key).some((o) => o.value === v)) {
      active[f.key] = v;
    }
  }
  return active;
}

export function applyFilters(
  items: Project[],
  active: ActiveFilters,
): Project[] {
  const entries = Object.entries(active) as [FacetKey, string | undefined][];
  return items.filter((p) =>
    entries.every(([k, v]) => !v || facetValue(p, k) === v),
  );
}

export function activeFiltersToQuery(
  active: ActiveFilters,
  facets: readonly FacetSpec[],
): string {
  const q = new URLSearchParams();
  for (const f of facets) {
    const v = active[f.key];
    if (v) q.set(f.key, v);
  }
  return q.toString();
}
