import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SITE_ORDER } from "@/lib/sites";
import { parseShowcaseCards } from "@/lib/showcase";
import { getShowcaseCard, showcaseCards } from "@/data/showcase";
import { ROOT, readText } from "./helpers/css";

const EXPECTED = {
  vance: {
    brand: "Teodor Vance, Builder",
    typeTag: "Personal portfolio",
    styleName: "Minimalist professional",
    features: [
      "Filterable project portfolio",
      "Downloadable portfolio PDF",
      "Consultation booking calendar",
    ],
  },
  halvorsen: {
    brand: "Halvorsen Pierce Construction",
    typeTag: "Company website",
    styleName: "Corporate executive",
    features: [
      "Interactive NYC project map",
      "Filterable portfolio and case studies",
      "RFP and subcontractor forms",
    ],
  },
  marrow: {
    brand: "Atelier Marrow Renovation",
    typeTag: "Company website",
    styleName: "Luxury architectural",
    features: [
      "Before-and-after slider",
      "Renovation cost estimator",
      "Consultation booking with photo uploads",
    ],
  },
  brightframe: {
    brand: "BrightFrame Build",
    typeTag: "Company website",
    styleName: "Modern, technology-driven",
    features: [
      "Scripted AI receptionist (EN/ES)",
      "Estimate request with lead scoring",
      "Simulated email and SMS follow-ups",
    ],
  },
  cinderwell: {
    brand: "Cinderwell Contracting",
    typeTag: "Company website",
    styleName: "Industrial bold",
    features: [
      "Client portal with demo login",
      "Progress dashboard and milestones",
      "Change-order approvals",
    ],
  },
} as const;

const ORDER = ["vance", "halvorsen", "marrow", "brightframe", "cinderwell"];

// A valid raw payload (deep-cloned per use) to mutate for rejection cases.
function valid(): Record<string, unknown>[] {
  return ORDER.map((site) => ({
    site,
    ...JSON.parse(JSON.stringify(EXPECTED[site as keyof typeof EXPECTED])),
  }));
}

describe("SITE_ORDER", () => {
  it("is the build order", () => {
    expect([...SITE_ORDER]).toEqual(ORDER);
  });
});

describe("showcase cards data", () => {
  it("has five cards in SITE_ORDER", () => {
    expect(showcaseCards.map((c) => c.site)).toEqual([...SITE_ORDER]);
  });

  for (const site of ORDER) {
    const want = EXPECTED[site as keyof typeof EXPECTED];
    it(`${site}: brand, type tag, style name and exactly 3 features`, () => {
      const card = getShowcaseCard(site as (typeof SITE_ORDER)[number]);
      expect(card.brand).toBe(want.brand);
      expect(card.typeTag).toBe(want.typeTag);
      expect(card.styleName).toBe(want.styleName);
      expect(card.features).toHaveLength(3);
      expect(card.features).toEqual([...want.features]);
      for (const f of card.features) expect(f.trim()).not.toBe("");
    });
  }

  it("hero images, when present, exist under public/ and are credited", () => {
    const credits = readText("public/images/CREDITS.md");
    for (const card of showcaseCards) {
      if (!card.hero) continue;
      expect(
        existsSync(path.join(ROOT, "public", card.hero.src)),
        `${card.site} hero file ${card.hero.src}`,
      ).toBe(true);
      expect(card.hero.alt.trim()).not.toBe("");
      expect(credits, `${card.site} hero credit`).toContain(card.hero.credit);
    }
  });
});

describe("parseShowcaseCards", () => {
  it("accepts the valid payload", () => {
    const cards = parseShowcaseCards(valid());
    expect(cards.map((c) => c.site)).toEqual(ORDER);
  });

  it("accepts an optional hero", () => {
    const raw = valid();
    raw[0].hero = { src: "/images/vance/x.jpg", alt: "x", credit: "x" };
    expect(parseShowcaseCards(raw)[0].hero?.src).toBe("/images/vance/x.jpg");
  });

  it("rejects non-array input", () => {
    expect(() => parseShowcaseCards({})).toThrow();
    expect(() => parseShowcaseCards(null)).toThrow();
  });

  it("rejects fewer than 3 features", () => {
    const raw = valid();
    (raw[0].features as string[]).pop();
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects more than 3 features", () => {
    const raw = valid();
    (raw[1].features as string[]).push("extra");
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects an empty feature string", () => {
    const raw = valid();
    (raw[2].features as string[])[1] = "   ";
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects an unknown site", () => {
    const raw = valid();
    raw[3].site = "ironline";
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects a bad type tag", () => {
    const raw = valid();
    raw[0].typeTag = "Agency website";
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects a duplicate site", () => {
    const raw = valid();
    raw[4].site = "vance";
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects the wrong order", () => {
    const raw = valid();
    [raw[0], raw[1]] = [raw[1], raw[0]];
    expect(() => parseShowcaseCards(raw)).toThrow();
  });

  it("rejects a missing card", () => {
    const raw = valid();
    raw.pop();
    expect(() => parseShowcaseCards(raw)).toThrow();
  });
});
