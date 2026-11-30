import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseAvailability,
  parseProjects,
  parseReferences,
  parseVanceProfile,
} from "@/lib/parse";
import { applyFilters } from "@/lib/filter";
import {
  availability,
  profile,
  projects,
  references,
  testimonials,
} from "@/data/vance";
import { ROOT, readText } from "./helpers/css";
import { webpSize } from "./helpers/webp";

const count = (cat: string) =>
  projects.filter((p) => p.category === cat).length;

describe("vance projects seed", () => {
  it("has exactly 9 projects, all for vance", () => {
    expect(projects).toHaveLength(9);
    for (const p of projects) expect(p.site).toBe("vance");
  });

  it("has the pinned category counts", () => {
    expect(count("Kitchens")).toBe(3);
    expect(count("Additions")).toBe(2);
    expect(count("Whole-home")).toBe(2);
    expect(count("Outdoor")).toBe(2);
  });

  it("spans years 2019 to 2025", () => {
    const years = projects.map((p) => p.year);
    expect(Math.min(...years)).toBe(2019);
    expect(Math.max(...years)).toBe(2025);
  });

  it("kitchens + 2023 matches exactly one project", () => {
    expect(
      applyFilters(projects, { category: "kitchens", year: "2023" }),
    ).toHaveLength(1);
  });

  it("kitchens + 2019 matches none", () => {
    expect(
      applyFilters(projects, { category: "kitchens", year: "2019" }),
    ).toHaveLength(0);
  });

  it("every project has a non-empty title, summary and unique id", () => {
    expect(new Set(projects.map((p) => p.id)).size).toBe(projects.length);
    for (const p of projects) {
      expect(p.title.trim()).not.toBe("");
      expect(p.summary.trim()).not.toBe("");
    }
  });
});

describe("vance people and profile seed", () => {
  it("has exactly 3 references with name, role and relation", () => {
    expect(references).toHaveLength(3);
    for (const r of references) {
      expect(r.name.trim()).not.toBe("");
      expect(r.role.trim()).not.toBe("");
      expect(r.relation.trim()).not.toBe("");
    }
  });

  it("has at least 3 testimonials", () => {
    expect(testimonials.length).toBeGreaterThanOrEqual(3);
  });

  it("has a bio of at least 2 paragraphs", () => {
    expect(profile.bio.length).toBeGreaterThanOrEqual(2);
    expect(profile.positioning.trim()).not.toBe("");
  });

  it("has at least 4 timeline entries in ascending year order", () => {
    expect(profile.timeline.length).toBeGreaterThanOrEqual(4);
    const years = profile.timeline.map((t) => t.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it("has at least 3 certifications", () => {
    expect(profile.certifications.length).toBeGreaterThanOrEqual(3);
  });
});

describe("vance availability seed", () => {
  it("matches the planned schedule", () => {
    expect(availability.timezone).toBe("America/New_York");
    expect(availability.slotMinutes).toBe(60);
    expect(availability.weekly).toEqual([
      { day: 2, start: "09:00", end: "12:00" },
      { day: 4, start: "09:00", end: "12:00" },
      { day: 6, start: "10:00", end: "12:00" },
    ]);
    expect(availability.blackoutDates).toEqual([
      "2026-12-17",
      "2026-12-24",
      "2026-12-31",
      "2027-01-01",
    ]);
  });
});

describe("vance images", () => {
  it("every ImageRef exists under public/ and is credited", () => {
    const credits = readText("public/images/CREDITS.md");
    const refs = [
      ...projects.flatMap((p) => p.images),
      ...(profile.portrait ? [profile.portrait] : []),
    ];
    expect(refs.length).toBeGreaterThan(0);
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

describe("vance real photos", () => {
  const items = [
    ...projects.flatMap((p) =>
      p.images.map((ref) => ({ ref, w: 1200, h: 800 })),
    ),
    ...(profile.portrait ? [{ ref: profile.portrait, w: 640, h: 800 }] : []),
  ];

  it("covers 9 project images and the portrait", () => {
    expect(items.length).toBeGreaterThanOrEqual(10);
  });

  it("every credit line has an https:// source, an author and a licence, and is not a placeholder", () => {
    const lines = readText("public/images/CREDITS.md").split("\n");
    for (const { ref } of items) {
      const matching = lines.filter((l) => l.includes(ref.credit));
      expect(matching.length, `credit line for ${ref.credit}`).toBeGreaterThan(
        0,
      );
      const line = matching.find(
        (l) =>
          /https:\/\//.test(l) &&
          /\b(author|photographer|photo by|by)\b/i.test(l) &&
          /licen[cs]e|CC0|CC BY|public domain/i.test(l) &&
          !/generated placeholder/i.test(l),
      );
      expect(
        line,
        `credit ${ref.credit} needs https:// source, author, licence, no "generated placeholder"`,
      ).toBeDefined();
    }
  });

  it("no Vance alt text says placeholder", () => {
    for (const { ref } of items) {
      expect(ref.alt.toLowerCase(), `alt for ${ref.src}`).not.toContain(
        "placeholder",
      );
    }
  });

  it("image files are real photos at the specified size (> 20 KB, 1200x800 / 640x800)", () => {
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

describe("vance hero seed", () => {
  it("has an eyebrow, two short headline lines and three stats", () => {
    expect(profile.hero.eyebrow.trim()).not.toBe("");
    expect(profile.hero.headline).toHaveLength(2);
    for (const line of profile.hero.headline) {
      expect(line.trim()).not.toBe("");
      expect(line.length).toBeLessThanOrEqual(18);
    }
    expect(profile.hero.stats).toHaveLength(3);
    for (const s of profile.hero.stats) {
      expect(s.value.trim()).not.toBe("");
      expect(s.label.trim()).not.toBe("");
    }
  });

  const base = (): Record<string, unknown> => ({
    ...JSON.parse(JSON.stringify(profile)),
  });
  const hero = (p: Record<string, unknown>) =>
    p.hero as { headline: string[]; stats: unknown[] };

  it("parseVanceProfile accepts the seed", () => {
    expect(parseVanceProfile(base()).hero.stats).toHaveLength(3);
  });

  it("parseVanceProfile rejects a missing hero", () => {
    const p = base();
    delete p.hero;
    expect(() => parseVanceProfile(p)).toThrow(/hero/);
  });

  it("parseVanceProfile rejects 2 stats", () => {
    const p = base();
    hero(p).stats.pop();
    expect(() => parseVanceProfile(p)).toThrow(/stats/);
  });

  it("parseVanceProfile rejects 4 stats", () => {
    const p = base();
    hero(p).stats.push({ value: "9", label: "Extra" });
    expect(() => parseVanceProfile(p)).toThrow(/stats/);
  });

  it("parseVanceProfile rejects an empty headline", () => {
    const p = base();
    hero(p).headline = [];
    expect(() => parseVanceProfile(p)).toThrow(/headline/);
  });

  it("parseVanceProfile rejects a 19-character headline line", () => {
    const p = base();
    hero(p).headline = ["One builder.", "x".repeat(19)];
    expect(() => parseVanceProfile(p)).toThrow(/headline/);
  });

  it("parseVanceProfile accepts an 18-character headline line", () => {
    const p = base();
    hero(p).headline = ["x".repeat(18)];
    expect(parseVanceProfile(p).hero.headline).toHaveLength(1);
  });
});

function validProject(): Record<string, unknown> {
  return {
    id: "p1",
    site: "vance",
    title: "Kitchen",
    slug: "kitchen",
    category: "Kitchens",
    year: 2023,
    images: [{ src: "/images/vance/a.webp", alt: "A kitchen", credit: "c" }],
    summary: "A kitchen.",
  };
}

describe("parseProjects", () => {
  it("accepts a valid payload", () => {
    expect(parseProjects([validProject()], "vance")).toHaveLength(1);
  });

  it("rejects the wrong site", () => {
    const p = { ...validProject(), site: "marrow" };
    expect(() => parseProjects([p], "vance")).toThrow();
  });

  it("rejects a duplicate id", () => {
    expect(() =>
      parseProjects([validProject(), validProject()], "vance"),
    ).toThrow();
  });

  it("rejects an empty image alt", () => {
    const p = validProject();
    p.images = [{ src: "/images/vance/a.webp", alt: "", credit: "c" }];
    expect(() => parseProjects([p], "vance")).toThrow();
  });

  it("rejects a non-integer year", () => {
    const p = { ...validProject(), year: 2023.5 };
    expect(() => parseProjects([p], "vance")).toThrow();
  });

  it("rejects non-array input", () => {
    expect(() => parseProjects({}, "vance")).toThrow();
  });
});

describe("parseReferences", () => {
  const ref = (n: number) => ({
    id: `r${n}`,
    name: `Name ${n}`,
    role: "Role",
    relation: "Relation",
  });

  it("accepts exactly 3", () => {
    expect(parseReferences([ref(1), ref(2), ref(3)])).toHaveLength(3);
  });

  it("rejects 2", () => {
    expect(() => parseReferences([ref(1), ref(2)])).toThrow();
  });

  it("rejects 4", () => {
    expect(() => parseReferences([ref(1), ref(2), ref(3), ref(4)])).toThrow();
  });
});

describe("parseAvailability", () => {
  const valid = () => ({
    timezone: "America/New_York",
    weekly: [{ day: 4, start: "09:00", end: "12:00" }],
    slotMinutes: 60,
    blackoutDates: ["2026-12-17"],
  });

  it("accepts a valid payload", () => {
    expect(parseAvailability(valid()).slotMinutes).toBe(60);
  });

  it('rejects a non-zero-padded time "9:00"', () => {
    const a = valid();
    a.weekly[0].start = "9:00";
    expect(() => parseAvailability(a)).toThrow();
  });

  it("rejects start >= end", () => {
    const a = valid();
    a.weekly[0].start = "12:00";
    expect(() => parseAvailability(a)).toThrow();
  });

  it("rejects day 7", () => {
    const a = valid();
    a.weekly[0].day = 7;
    expect(() => parseAvailability(a)).toThrow();
  });

  it("rejects slotMinutes 0", () => {
    const a = valid();
    a.slotMinutes = 0;
    expect(() => parseAvailability(a)).toThrow();
  });

  it('rejects blackout "2026-13-01"', () => {
    const a = valid();
    a.blackoutDates = ["2026-13-01"];
    expect(() => parseAvailability(a)).toThrow();
  });
});
