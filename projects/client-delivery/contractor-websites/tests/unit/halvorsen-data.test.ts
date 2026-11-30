import { existsSync, readdirSync, statSync } from "node:fs";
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
  parseHome,
} from "@/lib/parse-halvorsen";
import { ROOT, readText } from "./helpers/css";
import { webpSize } from "./helpers/webp";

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

const KEPT_SLUGS = [
  "kestrel-point-medical-pavilion",
  "meridian-hall-office-retrofit",
  "queensbridge-research-center",
  "astor-lane-academy",
];
const REMOVED_SLUGS = [
  "greenpoint-health-annex",
  "flatbush-charter-campus",
  "jamaica-trades-institute",
  "harlem-terrace-residences",
  "red-hook-logistics-loft",
  "bronx-river-community-clinic",
  "mott-haven-family-housing",
  "st-george-waterfront-pavilion",
];

describe("halvorsen projects seed", () => {
  it("has exactly 4 projects, all for halvorsen, with unique ids", () => {
    expect(projects).toHaveLength(4);
    for (const p of projects) expect(p.site).toBe("halvorsen");
    expect(new Set(projects.map((p) => p.id)).size).toBe(4);
    expect(new Set(projects.map((p) => p.slug)).size).toBe(4);
  });

  it("has exactly the four kept slugs and none of the removed ones", () => {
    expect(projects.map((p) => p.slug).sort()).toEqual([...KEPT_SLUGS].sort());
    for (const slug of REMOVED_SLUGS) {
      expect(
        projects.some((p) => p.slug === slug),
        slug,
      ).toBe(false);
    }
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
      Healthcare: 2,
      Education: 1,
      Commercial: 1,
    });
  });

  it("has the pinned borough counts", () => {
    expect(countBy("borough")).toEqual({
      Brooklyn: 1,
      Manhattan: 2,
      Queens: 1,
    });
  });

  it("spans years 2022 to 2025", () => {
    const years = projects.map((p) => p.year);
    expect(Math.min(...years)).toBe(2022);
    expect(Math.max(...years)).toBe(2025);
  });

  it("has the three used value bands in amount order with counts 1/1/2", () => {
    const opts = facetOptions(projects, "valueBand");
    expect(opts.map((o) => o.label)).toEqual([
      "$25M–$75M",
      "$75M–$150M",
      "$150M+",
    ]);
    expect(opts.map((o) => o.value)).toEqual(["25m-75m", "75m-150m", "150m"]);
    expect(opts.map((o) => o.count)).toEqual([1, 1, 2]);
  });

  it("filters: healthcare + brooklyn is only Kestrel Point (journey 2)", () => {
    expect(
      applyFilters(projects, { sector: "healthcare", borough: "brooklyn" }).map(
        (p) => p.id,
      ),
    ).toEqual([KESTREL_ID]);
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

  it("filters: education + queens is none", () => {
    expect(
      applyFilters(projects, { sector: "education", borough: "queens" }),
    ).toHaveLength(0);
  });

  it("filters: healthcare is 2 and value band 150m is 2", () => {
    expect(applyFilters(projects, { sector: "healthcare" })).toHaveLength(2);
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
  it("keeps its full option lists (they feed the RFP and subcontractor forms)", () => {
    expect([...taxonomy.sectors].sort()).toEqual([
      "Commercial",
      "Cultural",
      "Education",
      "Healthcare",
      "Residential",
    ]);
    expect([...taxonomy.boroughs].sort()).toEqual([
      "Bronx",
      "Brooklyn",
      "Manhattan",
      "Queens",
      "Staten Island",
    ]);
    expect(taxonomy.valueBands).toEqual([
      "Under $25M",
      "$25M–$75M",
      "$75M–$150M",
      "$150M+",
    ]);
  });

  it("every project's sector, borough and value band is in the taxonomy", () => {
    for (const p of projects) {
      expect(taxonomy.sectors, `${p.id} sector`).toContain(p.sector);
      expect(taxonomy.boroughs, `${p.id} borough`).toContain(p.borough);
      expect(taxonomy.valueBands, `${p.id} value band`).toContain(p.valueBand);
    }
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

describe("halvorsen home seed (Slice 2b hero headline)", () => {
  it("every shipped headline line is at most 14 characters", () => {
    expect(home.hero.headline).toHaveLength(3);
    for (const line of home.hero.headline) {
      expect(line.length, line).toBeLessThanOrEqual(14);
    }
  });
});

describe("parseHome headline rules", () => {
  const raw = (headline: string[]) => ({
    hero: {
      eyebrow: "E",
      headline,
      subhead: "S",
      image: { src: "/images/halvorsen/hero.webp", alt: "A", credit: "c" },
    },
    stats: [{ value: "1", label: "one" }],
    services: [{ id: "s1", title: "T", summary: "S" }],
    featuredProjectIds: [home.featuredProjectIds[0]],
  });

  it("accepts exactly three lines of at most 14 characters", () => {
    expect(() =>
      parseHome(raw(["Built for", "the city's", "institutions."]), projects),
    ).not.toThrow();
  });
  it("rejects a headline with two lines", () => {
    expect(() =>
      parseHome(raw(["Built for", "the city."]), projects),
    ).toThrow();
  });
  it("rejects a headline with four lines", () => {
    expect(() => parseHome(raw(["a", "b", "c", "d"]), projects)).toThrow();
  });
  it("rejects a headline line over 14 characters", () => {
    expect(() =>
      parseHome(raw(["Built for", "the city's", "institutions!!!!"]), projects),
    ).toThrow();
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

  it("has no gallery field in case-studies.json or on the parsed studies", () => {
    expect(readText("src/data/halvorsen/case-studies.json")).not.toMatch(
      /"gallery"/i,
    );
    for (const c of caseStudies) {
      expect(Object.keys(c), c.slug).not.toContain("gallery");
    }
  });

  it("has 4 metrics, and challenge and approach copy", () => {
    for (const c of caseStudies) {
      expect(c.metrics, c.slug).toHaveLength(4);
      for (const m of c.metrics) {
        expect(m.value.trim()).not.toBe("");
        expect(m.label.trim()).not.toBe("");
      }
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
    const refs = [home.hero.image, ...projects.flatMap((p) => p.images)];
    expect(refs.length).toBeGreaterThanOrEqual(1 + 4);
    for (const ref of refs) {
      expect(
        existsSync(path.join(ROOT, "public", ref.src)),
        `file ${ref.src}`,
      ).toBe(true);
      expect(ref.alt.trim(), `alt for ${ref.src}`).not.toBe("");
      expect(credits, `credit ${ref.credit}`).toContain(ref.credit);
    }
  });

  it("the 8 removed project images are gone from disk and CREDITS.md", () => {
    const credits = readText("public/images/CREDITS.md");
    for (const slug of REMOVED_SLUGS) {
      expect(
        existsSync(path.join(ROOT, "public/images/halvorsen", `${slug}.webp`)),
        `file ${slug}.webp`,
      ).toBe(false);
      expect(credits, `credit line for ${slug}`).not.toContain(
        `halvorsen/${slug}`,
      );
    }
  });

  it("public/images/halvorsen holds exactly hero.webp and the 4 project photos", () => {
    const files = readdirSync(
      path.join(ROOT, "public/images/halvorsen"),
    ).sort();
    expect(files).toEqual(
      ["hero.webp", ...KEPT_SLUGS.map((s) => `${s}.webp`)].sort(),
    );
  });

  it("has no gallery image files on disk", () => {
    const dir = path.join(ROOT, "public/images/halvorsen");
    const gallery = readdirSync(dir).filter((f) => /gallery/i.test(f));
    expect(gallery).toEqual([]);
  });

  it("CREDITS.md has no gallery lines for halvorsen", () => {
    const lines = readText("public/images/CREDITS.md")
      .split("\n")
      .filter((l) => /halvorsen/i.test(l) && /gallery/i.test(l));
    expect(lines).toEqual([]);
  });
});

describe("halvorsen real photos (hero and 4 projects)", () => {
  const items = [
    { ref: home.hero.image, w: 1920, h: 1080 },
    ...projects.flatMap((p) =>
      p.images.map((ref) => ({ ref, w: 1200, h: 800 })),
    ),
  ];

  it("covers the hero and 4 project photos", () => {
    expect(items).toHaveLength(5);
  });

  it("each credit line has an Unsplash source page URL and a licence, and is not a placeholder", () => {
    const lines = readText("public/images/CREDITS.md").split("\n");
    for (const { ref } of items) {
      const matching = lines.filter((l) => l.includes(ref.credit));
      expect(matching.length, `credit line for ${ref.credit}`).toBeGreaterThan(
        0,
      );
      const line = matching.find(
        (l) =>
          /https:\/\/unsplash\.com\/photos\/\S+/i.test(l) &&
          /licen[cs]e/i.test(l) &&
          !/generated placeholder/i.test(l),
      );
      expect(
        line,
        `credit ${ref.credit} needs an https://unsplash.com/photos/ source page and a licence, no "generated placeholder"`,
      ).toBeDefined();
    }
  });

  it("no alt text for the hero or the 4 project photos says placeholder", () => {
    for (const { ref } of items) {
      expect(ref.alt.toLowerCase(), `alt for ${ref.src}`).not.toContain(
        "placeholder",
      );
    }
  });

  it("image files are real photos at the specified size (> 20 KB, hero 1920x1080, projects 1200x800)", () => {
    for (const { ref, w, h } of items) {
      const file = path.join(ROOT, "public", ref.src);
      expect(statSync(file).size, `size of ${ref.src}`).toBeGreaterThan(
        20 * 1024,
      );
      expect(webpSize(file), `dimensions of ${ref.src}`).toEqual({
        width: w,
        height: h,
      });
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
