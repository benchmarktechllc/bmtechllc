import type { Agent, BusinessFunction } from "../../../core/content/schema";

export interface MapAgent {
  id: string;
  slug: string;
  name: string;
  summary: string;
}

export interface MapDepartment {
  id: string;
  name: string;
  summary: string;
  agents: MapAgent[];
}

/** Groups agents under their business function, keeping both source orders. Throws on an unknown functionId. */
export function buildSystemsMap(
  functions: readonly BusinessFunction[],
  agents: readonly Agent[],
): MapDepartment[] {
  const byId = new Map<string, MapDepartment>(
    functions.map((f) => [f.id, { id: f.id, name: f.name, summary: f.summary, agents: [] }]),
  );
  for (const a of agents) {
    const dept = byId.get(a.functionId);
    if (!dept) throw new Error(`Agent "${a.id}" has unknown functionId "${a.functionId}"`);
    dept.agents.push({ id: a.id, slug: a.slug, name: a.name, summary: a.summary });
  }
  return functions.map((f) => byId.get(f.id)!);
}
