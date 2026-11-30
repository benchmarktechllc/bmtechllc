import { describe, expect, it } from "vitest";
import {
  activeFiltersToQuery,
  applyFilters,
  facetOptions,
  parseActiveFilters,
  toSlug,
  type FacetSpec,
} from "@/lib/filter";
import type { Project } from "@/lib/types";

const facets: FacetSpec[] = [
  { key: "category", label: "Category", allLabel: "All categories" },
  { key: "year", label: "Year", allLabel: "All years" },
];

function project(id: string, category: string, year: number): Project {
  return {
    id,
    site: "vance",
    title: id,
    slug: id,
    category,
    year,
    images: [],
    summary: "s",
  };
}

const items: Project[] = [
  project("a", "Whole-home", 2021),
  project("b", "Kitchens", 2023),
  project("c", "Kitchens", 2021),
  project("d", "Additions", 2025),
];

describe("toSlug", () => {
  it("lowercases and hyphenates", () => {
    expect(toSlug("Whole-home")).toBe("whole-home");
    expect(toSlug("Open Plan Kitchens")).toBe("open-plan-kitchens");
  });
});

describe("facetOptions", () => {
  it("sorts categories alphabetically with counts", () => {
    const opts = facetOptions(items, "category");
    expect(opts.map((o) => [o.label, o.count])).toEqual([
      ["Additions", 1],
      ["Kitchens", 2],
      ["Whole-home", 1],
    ]);
    expect(opts.map((o) => o.value)).toEqual([
      "additions",
      "kitchens",
      "whole-home",
    ]);
  });

  it("sorts years descending", () => {
    const opts = facetOptions(items, "year");
    expect(opts.map((o) => o.value)).toEqual(["2025", "2023", "2021"]);
    expect(opts.find((o) => o.value === "2021")?.count).toBe(2);
  });
});

describe("facetOptions: valueBand", () => {
  const banded = (id: string, valueBand: string): Project => ({
    ...project(id, "Healthcare", 2024),
    site: "halvorsen",
    valueBand,
  });
  const bands: Project[] = [
    banded("a", "$150M+"),
    banded("b", "$75M–$150M"),
    banded("c", "Under $25M"),
    banded("d", "$25M–$75M"),
    banded("e", "$150M+"),
  ];

  it("orders bands by amount, not alphabetically", () => {
    const opts = facetOptions(bands, "valueBand");
    expect(opts.map((o) => o.value)).toEqual([
      "under-25m",
      "25m-75m",
      "75m-150m",
      "150m",
    ]);
    expect(opts.map((o) => o.label)).toEqual([
      "Under $25M",
      "$25M–$75M",
      "$75M–$150M",
      "$150M+",
    ]);
  });

  it("counts projects per band", () => {
    expect(facetOptions(bands, "valueBand").map((o) => o.count)).toEqual([
      1, 1, 1, 2,
    ]);
  });

  it("filters by the slugged band value", () => {
    expect(applyFilters(bands, { valueBand: "150m" }).map((p) => p.id)).toEqual(
      ["a", "e"],
    );
  });
});

describe("parseActiveFilters", () => {
  const parse = (q: string) =>
    parseActiveFilters(new URLSearchParams(q), facets, items);

  it("keeps known values", () => {
    expect(parse("category=kitchens&year=2023")).toEqual({
      category: "kitchens",
      year: "2023",
    });
  });

  it("drops unknown values", () => {
    expect(parse("category=pools")).toEqual({});
  });

  it("drops unknown keys", () => {
    expect(parse("colour=red&category=kitchens")).toEqual({
      category: "kitchens",
    });
  });

  it("drops non-numeric years", () => {
    expect(parse("year=abc")).toEqual({});
  });

  it("uses the first of repeated values", () => {
    expect(parse("category=kitchens&category=additions")).toEqual({
      category: "kitchens",
    });
  });
});

describe("applyFilters", () => {
  it("returns everything for no filters", () => {
    expect(applyFilters(items, {})).toHaveLength(4);
  });

  it("combines facets with AND", () => {
    expect(
      applyFilters(items, { category: "kitchens", year: "2023" }).map(
        (p) => p.id,
      ),
    ).toEqual(["b"]);
  });

  it("filters by one facet", () => {
    expect(applyFilters(items, { year: "2021" }).map((p) => p.id)).toEqual([
      "a",
      "c",
    ]);
  });
});

describe("activeFiltersToQuery", () => {
  it("serializes in facet order without a leading ?", () => {
    expect(
      activeFiltersToQuery({ year: "2023", category: "kitchens" }, facets),
    ).toBe("category=kitchens&year=2023");
  });

  it("omits empty values", () => {
    expect(activeFiltersToQuery({ year: "2023" }, facets)).toBe("year=2023");
    expect(activeFiltersToQuery({}, facets)).toBe("");
  });
});
