import { describe, expect, it } from "vitest";
import { agents, businessFunctions, industries } from "../../src/content";
import {
  catalogFilterQuery,
  filterAgents,
  parseCatalogFilter,
  type CatalogFilter,
} from "../../src/core/catalog";

const fnIds = businessFunctions.map((f) => f.id);
const indIds = industries.map((i) => i.id);
const q = (s: string) => new URLSearchParams(s);
const none: CatalogFilter = { functionId: null, industryId: null };

describe("filterAgents", () => {
  it("returns all agents in content order with no filter", () => {
    expect(filterAgents(agents, none).map((a) => a.id)).toEqual(agents.map((a) => a.id));
  });
  it("filters by function", () => {
    expect(filterAgents(agents, { ...none, functionId: "sales" }).map((a) => a.id)).toEqual([
      "lead-qualifier",
      "proposal-drafter",
    ]);
  });
  it("filters by industry", () => {
    const r = filterAgents(agents, { ...none, industryId: "healthcare" });
    expect(r.length).toBeGreaterThan(0);
    for (const a of r) expect(a.industryIds).toContain("healthcare");
    expect(r.map((a) => a.id)).toEqual(
      agents.filter((a) => a.industryIds.includes("healthcare")).map((a) => a.id),
    );
  });
  it("combines function and industry with AND", () => {
    const r = filterAgents(agents, { functionId: "sales", industryId: "professional-services" });
    expect(r.map((a) => a.id)).toEqual(["lead-qualifier", "proposal-drafter"]);
    expect(
      filterAgents(agents, { functionId: "sales", industryId: "retail" }).map((a) => a.id),
    ).toEqual(["lead-qualifier"]);
  });
  it("returns an empty array for Sales and Healthcare", () => {
    expect(filterAgents(agents, { functionId: "sales", industryId: "healthcare" })).toEqual([]);
  });
  it("does not mutate its input", () => {
    const copy = structuredClone(agents);
    filterAgents(agents, { functionId: "it", industryId: "retail" });
    expect(agents).toEqual(copy);
  });
});

describe("parseCatalogFilter", () => {
  it("reads valid ids", () => {
    expect(parseCatalogFilter(q("function=sales&industry=retail"), fnIds, indIds)).toEqual({
      functionId: "sales",
      industryId: "retail",
    });
  });
  it("treats missing params as null", () => {
    expect(parseCatalogFilter(q(""), fnIds, indIds)).toEqual(none);
  });
  it("turns unknown or garbage values into null, independently", () => {
    expect(
      parseCatalogFilter(q("function=%3Cscript%3E&industry=healthcare"), fnIds, indIds),
    ).toEqual({ functionId: null, industryId: "healthcare" });
    expect(parseCatalogFilter(q("function=sales&industry=zzz"), fnIds, indIds)).toEqual({
      functionId: "sales",
      industryId: null,
    });
    expect(parseCatalogFilter(q("function=&industry="), fnIds, indIds)).toEqual(none);
    expect(parseCatalogFilter(q("function=SALES"), fnIds, indIds)).toEqual(none);
  });
  it("ignores prototype-like keys", () => {
    expect(parseCatalogFilter(q("function=__proto__&industry=constructor"), fnIds, indIds)).toEqual(
      none,
    );
  });
});

describe("catalogFilterQuery", () => {
  it("is empty for no filter", () => {
    expect(catalogFilterQuery(none)).toBe("");
  });
  it("builds the query string", () => {
    expect(catalogFilterQuery({ functionId: "sales", industryId: null })).toBe("?function=sales");
    expect(catalogFilterQuery({ functionId: null, industryId: "retail" })).toBe("?industry=retail");
    expect(catalogFilterQuery({ functionId: "sales", industryId: "retail" })).toBe(
      "?function=sales&industry=retail",
    );
  });
  it("round-trips with parseCatalogFilter for every combination", () => {
    for (const f of [null, ...fnIds])
      for (const i of [null, ...indIds]) {
        const filter = { functionId: f, industryId: i };
        const qs = catalogFilterQuery(filter);
        expect(parseCatalogFilter(new URLSearchParams(qs), fnIds, indIds)).toEqual(filter);
      }
  });
});
