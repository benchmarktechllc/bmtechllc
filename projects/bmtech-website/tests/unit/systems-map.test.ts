import { describe, expect, it } from "vitest";
import { agents } from "../../src/content/agents";
import { businessFunctions } from "../../src/content/functions";
import { buildSystemsMap } from "../../src/concepts/blueprint/home/systems-map";

describe("buildSystemsMap", () => {
  const map = buildSystemsMap(businessFunctions, agents);

  it("keeps businessFunctions order with id, name and summary", () => {
    expect(map.map((d) => d.id)).toEqual(businessFunctions.map((f) => f.id));
    map.forEach((d, i) => {
      expect(d.name).toBe(businessFunctions[i]!.name);
      expect(d.summary).toBe(businessFunctions[i]!.summary);
    });
  });

  it("has 6 departments, each with at least one agent", () => {
    expect(map).toHaveLength(6);
    for (const d of map) expect(d.agents.length).toBeGreaterThan(0);
  });

  it("places every agent exactly once, in catalog order within a department", () => {
    const placed = map.flatMap((d) => d.agents.map((a) => a.id));
    expect([...placed].sort()).toEqual(agents.map((a) => a.id).sort());
    expect(new Set(placed).size).toBe(placed.length);
    for (const d of map) {
      expect(d.agents.map((a) => a.id)).toEqual(
        agents.filter((a) => a.functionId === d.id).map((a) => a.id),
      );
    }
  });

  it("exposes only id, slug, name and summary for each agent", () => {
    for (const a of map.flatMap((d) => d.agents)) {
      expect(Object.keys(a).sort()).toEqual(["id", "name", "slug", "summary"]);
    }
  });

  it("throws on an agent whose functionId is unknown", () => {
    const bad = [...agents, { ...agents[0]!, id: "ghost", slug: "ghost", functionId: "nope" }];
    expect(() => buildSystemsMap(businessFunctions, bad as typeof agents)).toThrow();
  });
});
