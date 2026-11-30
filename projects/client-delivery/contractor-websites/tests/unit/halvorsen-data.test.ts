import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  caseStudies,
  caseStudyForProject,
  caseStudySlugs,
  formOptions,
  getCaseStudy,
  home,
  projects,
  taxonomy,
  testimonials,
} from "@/data/halvorsen";
import { applyFilters, facetOptions } from "@/lib/filter";
import { isInNyc } from "@/lib/map";
import { parseProjects } from "@/lib/parse";
import {
  parseCaseStudies,
  parseHalvorsenProjects,
} from "@/lib/parse-halvorsen";
import { ROOT, readText } from "./helpers/css";

const KESTREL_ID = "hp-kestrel-point-medical-pavilion";
const KESTREL_SLUG = "kestrel-point-medical-pavilion";
const MERIDIAN_SLUG = "meridian-hall-office-retrofit";

const countBy = (key: "sector" | "borough" | "valueBand") => {
  const out: Record<string, number> = {};
  for (const p of projects) {
    const v = p[key] ?? "";
    out[v] = (out[v] ?? 0) + 1;
  }
  return out;
};

describe("halvorsen projects seed", () => {
  it("has exactly 12 projects, all for halvorsen, with unique ids", () => {
    expect(projects).toHaveLength(12);
    for (const p of projects) expect(p.site).toBe("halvorsen");
    expect(new Set(projects.map((p) => p.id)).size).toBe(12);
    expect(new Set(projects.map((p) => p.slug)).size).toBe(12);
  });

  it("gives every project the map and filter fields", () => {
    for (const p of projects) {
      expect(p.sector, p.id).toBeTruthy();
      expect(p.borough, p.id).toBeTruthy();
      expect(p.valueBand, p.id).toBeTruthy();
      expect(
        Number.isInteger(p.sqft) && (p.sqft ?? 0) > 0,
        `${p.id} sqft`,
      ).toBe(true);
      expect(isInNyc(p.lat as number, p.lng as number), `${p.id} in NYC`).toBe(
        true,
      );
    }
  });

  it("has the pinned sector counts", () => {
    expect(countBy("sector")).toEqual({
      Healthcare: 4,
      Education: 3,
      Commercial: 2,
      Residential: 2,
      Cultural: 1,
    });
  });

  it("has the pinned borough counts", () => {
    expect(countBy("borough")).toEqual({
      Brooklyn: 4,
      Manhattan: 3,
      Queens: 2,
      Bronx: 2,
      "Staten Island": 1,
    });
  });

  it("spans years 2018 to 2025", () => {
    const years = projects.map((p) => p.year);
    expect(Math.min(...years)).toBe(2018);
    expect(Math.max(...years)).toBe(2025);
  });

  it("has the four value bands in amount order with counts 3/4/3/2", () => {
    const opts = facetOptions(projects, "valueBand");
    expect(opts.map((o) => o.label)).toEqual([
      "Under $25M",
      "$25M–$75M",
      "$75M–$150M",
      "$150M+",
    ]);
    expect(opts.map((o) => o.value)).toEqual([
      "under-25m",
      "25m-75m",
      "75m-150m",
      "150m",
    ]);
    expect(opts.map((o) => o.count)).toEqual([3, 4, 3, 2]);
  });

  it("filters: healthcare + brooklyn is 2", () => {
    expect(
      applyFilters(projects, { sector: "healthcare", borough: "brooklyn" }),
    ).toHaveLength(2);
  });

  it("filters: healthcare + brooklyn + 2024 is only Kestrel Point", () => {
    expect(
      applyFilters(projects, {
        sector: "healthcare",
        borough: "brooklyn",
        year: "2024",
      }).map((p) => p.id),
    ).toEqual([KESTREL_ID]);
  });

  it("filters: cultural + bronx is none", () => {
    expect(
      applyFilters(projects, { sector: "cultural", borough: "bronx" }),
    ).toHaveLength(0);
  });

  it("filters: value band 150m is 2", () => {
    expect(applyFilters(projects, { valueBand: "150m" })).toHaveLength(2);
  });

  it("keeps every pin at least 0.015 degrees from every other pin", () => {
    for (let i = 0; i < projects.length; i++) {
      for (let j = i + 1; j < projects.length; j++) {
        const a = projects[i];
        const b = projects[j];
        const d = Math.hypot(
          (a.lat as number) - (b.lat as number),
          (a.lng as number) - (b.lng as number),
        );
        expect(d, `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(0.015);
      }
    }
  });

  it("keeps coordinates neighborhood-level (at most 3 decimals)", () => {
    for (const p of projects) {
      for (const v of [p.lat as number, p.lng as number]) {
        expect(Math.abs(v * 1000 - Math.round(v * 1000)), p.id).toBeLessThan(
          1e-6,
        );
      }
    }
  });

  it("has Kestrel Point as Brooklyn healthcare, 2024, $150M+", () => {
    const k = projects.find((p) => p.id === KESTREL_ID);
    expect(k).toBeDefined();
    expect(k!.slug).toBe(KESTREL_SLUG);
    expect(k!.borough).toBe("Brooklyn");
    expect(k!.sector).toBe("Healthcare");
    expect(k!.year).toBe(2024);
    expect(k!.valueBand).toBe("$150M+");
  });
});

describe("halvorsen taxonomy", () => {
  it("lists the sectors, boroughs and value bands used by the projects", () => {
    const sectors = [
      "Cultural",
      "Commercial",
      "Education",
      "Healthcare",
      "Residential",
    ];
    const boroughs = [
      "Bronx",
      "Brooklyn",
      "Manhattan",
      "Queens",
      "Staten Island",
    ];
    expect([...taxonomy.sectors].sort()).toEqual(sectors.sort());
    expect([...taxonomy.boroughs].sort()).toEqual(boroughs.sort());
    expect(taxonomy.valueBands).toEqual([
      "Under $25M",
      "$25M–$75M",
      "$75M–$150M",
      "$150M+",
    ]);
  });
});

describe("halvorsen home seed", () => {
  it("has a 3-line hero headline", () => {
    expect(home.hero.headline).toHaveLength(3);
    for (const line of home.hero.headline) expect(line.trim()).not.toBe("");
  });

  it("has 4 stats including 2.4M sq ft delivered", () => {
    expect(home.stats).toHaveLength(4);
    expect(home.stats).toContainEqual({
      value: "2.4M",
      label: "sq ft delivered",
    });
  });

  it("has 4 services with unique ids", () => {
    expect(home.services).toHaveLength(4);
    expect(new Set(home.services.map((s) => s.id)).size).toBe(4);
  });

  it("features 3 existing projects including both case-study projects", () => {
    expect(home.featuredProjectIds).toHaveLength(3);
    const ids = new Set(projects.map((p) => p.id));
    for (const id of home.featuredProjectIds)
      expect(ids.has(id), id).toBe(true);
    const studyProjects = caseStudies.map((c) => c.projectId);
    for (const id of studyProjects) {
      expect(home.featuredProjectIds).toContain(id);
    }
  });

  it("has 3 testimonials", () => {
    expect(testimonials).toHaveLength(3);
  });
});

describe("halvorsen case studies seed", () => {
  it("has exactly the two planned case studies", () => {
    expect(caseStudies.map((c) => c.slug).sort()).toEqual(
      [KESTREL_SLUG, MERIDIAN_SLUG].sort(),
    );
    expect([...caseStudySlugs()].sort()).toEqual(
      [KESTREL_SLUG, MERIDIAN_SLUG].sort(),
    );
  });

  it("matches each study to a project with the same slug", () => {
    for (const c of caseStudies) {
      const p = projects.find((x) => x.id === c.projectId);
      expect(p, c.slug).toBeDefined();
      expect(c.slug).toBe(p!.slug);
    }
  });

  it("puts Meridian Hall in Manhattan commercial", () => {
    const p = projects.find((x) => x.slug === MERIDIAN_SLUG)!;
    expect(p.borough).toBe("Manhattan");
    expect(p.sector).toBe("Commercial");
  });

  it("has 4 metrics, 4 gallery images, and challenge and approach copy", () => {
    for (const c of caseStudies) {
      expect(c.metrics, c.slug).toHaveLength(4);
      for (const m of c.metrics) {
        expect(m.value.trim()).not.toBe("");
        expect(m.label.trim()).not.toBe("");
      }
      expect(c.gallery, c.slug).toHaveLength(4);
      expect(c.challenge.length, c.slug).toBeGreaterThanOrEqual(1);
      expect(c.approach.length, c.slug).toBeGreaterThanOrEqual(1);
      expect(c.title.trim()).not.toBe("");
      expect(c.client.trim()).not.toBe("");
      expect(c.deck.trim()).not.toBe("");
    }
  });

  it("getCaseStudy finds a slug and returns undefined for an unknown one", () => {
    expect(getCaseStudy(KESTREL_SLUG)?.projectId).toBe(KESTREL_ID);
    expect(getCaseStudy("nope")).toBeUndefined();
  });

  it("caseStudyForProject links a project to its study", () => {
    expect(caseStudyForProject(KESTREL_ID)?.slug).toBe(KESTREL_SLUG);
    const other = projects.find(
      (p) => !caseStudies.some((c) => c.projectId === p.id),
    )!;
    expect(caseStudyForProject(other.id)).toBeUndefined();
  });
});

describe("halvorsen form options seed", () => {
  it("has non-empty, unique option lists", () => {
    for (const key of [
      "deliveryMethods",
      "trades",
      "glLimits",
      "unionStatuses",
    ] as const) {
      const list = formOptions[key];
      expect(list.length, key).toBeGreaterThanOrEqual(2);
      expect(new Set(list.map((o) => o.value)).size, key).toBe(list.length);
      for (const o of list) {
        expect(o.value.trim(), key).not.toBe("");
        expect(o.label.trim(), key).not.toBe("");
      }
    }
  });
});

describe("halvorsen images", () => {
  it("every ImageRef exists under public/ and is credited", () => {
    const credits = readText("public/images/CREDITS.md");
    const refs = [
      home.hero.image,
      ...projects.flatMap((p) => p.images),
      ...caseStudies.flatMap((c) => c.gallery),
    ];
    expect(refs.length).toBeGreaterThanOrEqual(1 + 12 + 8);
    for (const ref of refs) {
      expect(
        existsSync(path.join(ROOT, "public", ref.src)),
        `file ${ref.src}`,
      ).toBe(true);
      expect(ref.alt.trim(), `alt for ${ref.src}`).not.toBe("");
      expect(credits, `credit ${ref.credit}`).toContain(ref.credit);
    }
  });
});

function validProject(): Record<string, unknown> {
  return {
    id: "hp-test",
    site: "halvorsen",
    title: "Test Pavilion",
    slug: "test-pavilion",
    category: "Healthcare",
    sector: "Healthcare",
    borough: "Brooklyn",
    year: 2024,
    valueBand: "$150M+",
    sqft: 180000,
    lat: 40.65,
    lng: -73.95,
    images: [
      { src: "/images/halvorsen/a.webp", alt: "A pavilion", credit: "c" },
    ],
    summary: "A test project.",
  };
}

describe("parseHalvorsenProjects", () => {
  it("accepts a valid payload", () => {
    expect(parseHalvorsenProjects([validProject()])).toHaveLength(1);
  });

  it("rejects an unknown borough", () => {
    const p = { ...validProject(), borough: "Jersey City" };
    expect(() => parseHalvorsenProjects([p])).toThrow();
  });

  it("rejects a latitude outside NYC", () => {
    const p = { ...validProject(), lat: 41.5 };
    expect(() => parseHalvorsenProjects([p])).toThrow();
  });

  it("rejects a longitude outside NYC", () => {
    const p = { ...validProject(), lng: -75 };
    expect(() => parseHalvorsenProjects([p])).toThrow();
  });

  it("rejects a missing value band", () => {
    const p = validProject();
    delete p.valueBand;
    expect(() => parseHalvorsenProjects([p])).toThrow();
  });

  it("rejects a missing coordinate", () => {
    const p = validProject();
    delete p.lat;
    expect(() => parseHalvorsenProjects([p])).toThrow();
  });

  it("rejects a duplicate slug", () => {
    const a = validProject();
    const b = { ...validProject(), id: "hp-test-2" };
    expect(() => parseHalvorsenProjects([a, b])).toThrow();
  });

  it("rejects a duplicate id", () => {
    expect(() =>
      parseHalvorsenProjects([validProject(), validProject()]),
    ).toThrow();
  });
});

function validStudy(): Record<string, unknown> {
  const img = (n: number) => ({
    src: `/images/halvorsen/g${n}.webp`,
    alt: `Gallery ${n}`,
    credit: "c",
  });
  return {
    slug: "test-pavilion",
    projectId: "hp-test",
    title: "Test Pavilion",
    client: "Test Client",
    deck: "A deck.",
    challenge: ["The challenge."],
    approach: ["The approach."],
    metrics: [
      { value: "1", label: "one" },
      { value: "2", label: "two" },
      { value: "3", label: "three", detail: "detail" },
      { value: "4", label: "four" },
    ],
    gallery: [img(1), img(2), img(3), img(4)],
  };
}

describe("parseCaseStudies", () => {
  const known = () => parseHalvorsenProjects([validProject()]);

  it("accepts a valid payload", () => {
    expect(parseCaseStudies([validStudy()], known())).toHaveLength(1);
  });

  it("rejects a case study for an unknown project id", () => {
    const s = { ...validStudy(), projectId: "hp-missing" };
    expect(() => parseCaseStudies([s], known())).toThrow();
  });

  it("rejects a duplicate slug", () => {
    expect(() =>
      parseCaseStudies([validStudy(), validStudy()], known()),
    ).toThrow();
  });

  it("rejects empty challenge copy", () => {
    const s = { ...validStudy(), challenge: [] };
    expect(() => parseCaseStudies([s], known())).toThrow();
  });
});

describe("parseProjects keeps the optional map fields", () => {
  const base = () => ({
    id: "p1",
    site: "halvorsen",
    title: "T",
    slug: "t",
    category: "Healthcare",
    year: 2024,
    images: [{ src: "/images/halvorsen/a.webp", alt: "A", credit: "c" }],
    summary: "S",
  });

  it("returns sqft, lat and lng when present", () => {
    const [p] = parseProjects(
      [{ ...base(), sqft: 120000, lat: 40.65, lng: -73.95 }],
      "halvorsen",
    );
    expect(p.sqft).toBe(120000);
    expect(p.lat).toBe(40.65);
    expect(p.lng).toBe(-73.95);
  });

  it("leaves them undefined when absent", () => {
    const [p] = parseProjects([base()], "halvorsen");
    expect(p.sqft).toBeUndefined();
    expect(p.lat).toBeUndefined();
    expect(p.lng).toBeUndefined();
  });

  it("rejects a non-positive or fractional sqft", () => {
    expect(() =>
      parseProjects([{ ...base(), sqft: 0 }], "halvorsen"),
    ).toThrow();
    expect(() =>
      parseProjects([{ ...base(), sqft: 1200.5 }], "halvorsen"),
    ).toThrow();
  });

  it("rejects non-finite coordinates", () => {
    expect(() =>
      parseProjects([{ ...base(), lat: "40.6" }], "halvorsen"),
    ).toThrow();
    expect(() =>
      parseProjects([{ ...base(), lng: Number.NaN }], "halvorsen"),
    ).toThrow();
  });
});
