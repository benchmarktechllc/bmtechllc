import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readText } from "./helpers/css";
import { webpSize } from "./helpers/webp";

// Modules are imported lazily so a missing module fails only its own tests.
const loadData = () => import("@/data/marrow");
const loadParsers = () => import("@/lib/parse-marrow");

const ROOMS = ["kitchen", "primary-bath", "guest-bath"];
const PAIR_IDS = ["ashgrove-kitchen", "travertine-primary-bath"];
const GALLERY_FILES: Record<string, string[]> = {
  kitchens: ["gallery-kitchens-01", "gallery-kitchens-02"],
  bathrooms: ["gallery-bathrooms-01"],
  inspiration: ["gallery-inspiration-01"],
};

interface Ref {
  src: string;
  alt: string;
  credit: string;
}

async function allRefs(): Promise<{ ref: Ref; w: number; h: number }[]> {
  const { home, beforeAfter, gallery } = await loadData();
  return [
    { ref: home.hero.image as Ref, w: 1920, h: 1080 },
    ...beforeAfter.flatMap((p) => [
      { ref: p.before as Ref, w: 1500, h: 1000 },
      { ref: p.after as Ref, w: 1500, h: 1000 },
    ]),
    ...gallery.flatMap((t) =>
      t.items.map((i) => ({ ref: i.image as Ref, w: 1200, h: 800 })),
    ),
  ];
}

describe("marrow estimate rates seed", () => {
  it("has the three rooms with labels and per-sq-ft rates", async () => {
    const { estimateRates } = await loadData();
    expect(
      estimateRates.roomTypes.map((r) => [r.id, r.label, r.basePerSqft]),
    ).toEqual([
      ["kitchen", "Kitchen", 450],
      ["primary-bath", "Primary bath", 550],
      ["guest-bath", "Guest bath", 420],
    ]);
  });

  it("has the three tiers with multipliers", async () => {
    const { estimateRates } = await loadData();
    expect(
      estimateRates.tiers.map((t) => [t.id, t.label, t.multiplier]),
    ).toEqual([
      ["essential", "Essential", 1.0],
      ["premium", "Premium", 1.35],
      ["bespoke", "Bespoke", 1.8],
    ]);
  });

  it("has the five options in order with flat amounts", async () => {
    const { estimateRates } = await loadData();
    expect(estimateRates.options.map((o) => [o.id, o.flat])).toEqual([
      ["heated-floors", 3200],
      ["custom-cabinetry", 14500],
      ["steam-shower", 9800],
      ["lighting-design", 4800],
      ["wall-relocation", 7500],
    ]);
    for (const o of estimateRates.options) {
      expect(o.label.trim(), o.id).not.toBe("");
    }
  });

  it("scopes options to rooms and only references known rooms", async () => {
    const { estimateRates } = await loadData();
    const by = Object.fromEntries(
      estimateRates.options.map((o) => [o.id, [...o.appliesTo].sort()]),
    );
    for (const o of estimateRates.options) {
      for (const room of o.appliesTo) expect(ROOMS, o.id).toContain(room);
    }
    expect(by["heated-floors"]).toEqual([...ROOMS].sort());
    expect(by["lighting-design"]).toEqual([...ROOMS].sort());
    expect(by["wall-relocation"]).toEqual([...ROOMS].sort());
    expect(by["custom-cabinetry"]).toEqual(["kitchen"]);
    expect(by["steam-shower"]).toEqual(["primary-bath"]);
  });

  it("has a 30 to 1500 sq ft range defaulting to 180", async () => {
    const { estimateRates } = await loadData();
    expect(estimateRates.sqft).toEqual({ min: 30, max: 1500, default: 180 });
  });
});

describe("marrow before/after seed", () => {
  it("has exactly the two pairs", async () => {
    const { beforeAfter } = await loadData();
    expect(beforeAfter.map((p) => p.id)).toEqual(PAIR_IDS);
  });

  it("gives each pair a title, room, summary and before/after images at the planned paths", async () => {
    const { beforeAfter } = await loadData();
    for (const p of beforeAfter) {
      expect(p.title.trim(), p.id).not.toBe("");
      expect(p.room.trim(), p.id).not.toBe("");
      expect(p.summary.trim(), p.id).not.toBe("");
      expect(p.before.src).toBe(`/images/marrow/${p.id}-before.webp`);
      expect(p.after.src).toBe(`/images/marrow/${p.id}-after.webp`);
    }
  });
});

describe("marrow gallery seed", () => {
  it("has the three tabs in order with their labels", async () => {
    const { gallery } = await loadData();
    expect(gallery.map((t) => [t.id, t.label])).toEqual([
      ["kitchens", "Kitchens"],
      ["bathrooms", "Bathrooms"],
      ["inspiration", "Inspiration"],
    ]);
  });

  it("has 4 photos in total: Kitchens 2, Bathrooms 1, Inspiration 1", async () => {
    const { gallery } = await loadData();
    expect(gallery.map((t) => t.items.length)).toEqual([2, 1, 1]);
    expect(gallery.flatMap((t) => t.items)).toHaveLength(4);
  });

  it("has unique item ids, captions, and the planned image files per tab", async () => {
    const { gallery } = await loadData();
    const ids = gallery.flatMap((t) => t.items.map((i) => i.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const tab of gallery) {
      expect(
        tab.items.map((i) => i.image.src),
        tab.id,
      ).toEqual(GALLERY_FILES[tab.id].map((f) => `/images/marrow/${f}.webp`));
      for (const item of tab.items) {
        expect(item.caption.trim(), item.id).not.toBe("");
      }
    }
  });
});

describe("marrow home seed", () => {
  it("has 2 or 3 headline lines of at most 16 characters", async () => {
    const { home } = await loadData();
    expect(home.hero.headline.length).toBeGreaterThanOrEqual(2);
    expect(home.hero.headline.length).toBeLessThanOrEqual(3);
    for (const line of home.hero.headline) {
      expect(line.trim(), line).not.toBe("");
      expect(line.length, line).toBeLessThanOrEqual(16);
    }
    expect(home.hero.eyebrow.trim()).not.toBe("");
    expect(home.hero.subhead.trim()).not.toBe("");
  });

  it("uses the planned hero image", async () => {
    const { home } = await loadData();
    expect(home.hero.image.src).toBe("/images/marrow/hero.webp");
  });
});

describe("marrow testimonials and availability seed", () => {
  it("has 3 testimonials", async () => {
    const { testimonials } = await loadData();
    expect(testimonials).toHaveLength(3);
    expect(new Set(testimonials.map((t) => t.id)).size).toBe(3);
  });

  it("offers 60-minute slots Tue and Thu 10:00 to 16:00 and Sat 10:00 to 13:00 (New York)", async () => {
    const { availability } = await loadData();
    expect(availability.timezone).toBe("America/New_York");
    expect(availability.slotMinutes).toBe(60);
    expect(availability.weekly).toEqual([
      { day: 2, start: "10:00", end: "16:00" },
      { day: 4, start: "10:00", end: "16:00" },
      { day: 6, start: "10:00", end: "13:00" },
    ]);
    expect(availability.blackoutDates).toContain("2026-12-17");
    expect(availability.blackoutDates).toContain("2026-12-24");
  });

  it("is registered in the availability registry", async () => {
    const { getAvailability } = await import("@/data/availability");
    const a = getAvailability("marrow");
    expect(a).toBeDefined();
    expect(a?.slotMinutes).toBe(60);
  });
});

describe("marrow images", () => {
  it("covers the hero, 2x2 pair images and 4 gallery photos (9 in all)", async () => {
    expect(await allRefs()).toHaveLength(9);
  });

  it("every ImageRef exists under public/, has alt text that is not a placeholder, and a marrow/<stem> credit key listed in CREDITS.md", async () => {
    const credits = readText("public/images/CREDITS.md");
    for (const { ref } of await allRefs()) {
      expect(
        existsSync(path.join(ROOT, "public", ref.src)),
        `file ${ref.src}`,
      ).toBe(true);
      expect(ref.alt.trim(), `alt for ${ref.src}`).not.toBe("");
      expect(ref.alt.toLowerCase(), `alt for ${ref.src}`).not.toContain(
        "placeholder",
      );
      const stem = path.basename(ref.src, ".webp");
      expect(ref.credit, `credit key for ${ref.src}`).toBe(`marrow/${stem}`);
      expect(credits, `CREDITS.md line for ${ref.credit}`).toContain(
        ref.credit,
      );
    }
  });

  it("has the planned dimensions (hero 1920x1080, pairs 1500x1000, gallery 1200x800)", async () => {
    for (const { ref, w, h } of await allRefs()) {
      expect(
        webpSize(path.join(ROOT, "public", ref.src)),
        `dimensions of ${ref.src}`,
      ).toEqual({ width: w, height: h });
    }
  });

  it("public/images/marrow holds exactly the 9 planned files", () => {
    const want = [
      "hero.webp",
      ...PAIR_IDS.flatMap((id) => [`${id}-before.webp`, `${id}-after.webp`]),
      ...Object.values(GALLERY_FILES)
        .flat()
        .map((f) => `${f}.webp`),
    ].sort();
    expect(readdirSync(path.join(ROOT, "public/images/marrow")).sort()).toEqual(
      want,
    );
  });
});

describe("marrow old seed removed", () => {
  it("src/data/marrow/projects.json is gone and the data module no longer exports projects", async () => {
    expect(existsSync(path.join(ROOT, "src/data/marrow/projects.json"))).toBe(
      false,
    );
    const mod = (await loadData()) as Record<string, unknown>;
    expect("projects" in mod).toBe(false);
  });
});

// ---- parsers -------------------------------------------------------------

const img = (stem: string) => ({
  src: `/images/marrow/${stem}.webp`,
  alt: "A bright renovated room",
  credit: `marrow/${stem}`,
});

const validRates = () => ({
  roomTypes: [
    { id: "kitchen", label: "Kitchen", basePerSqft: 450 },
    { id: "guest-bath", label: "Guest bath", basePerSqft: 420 },
  ],
  tiers: [
    { id: "essential", label: "Essential", multiplier: 1 },
    { id: "premium", label: "Premium", multiplier: 1.35 },
  ],
  options: [
    {
      id: "heated-floors",
      label: "Heated floors",
      flat: 3200,
      appliesTo: ["kitchen", "guest-bath"],
    },
  ],
  sqft: { min: 30, max: 1500, default: 180 },
});

describe("parseEstimateRates", () => {
  it("accepts a valid payload", async () => {
    const { parseEstimateRates } = await loadParsers();
    expect(parseEstimateRates(validRates()).roomTypes).toHaveLength(2);
  });

  const bad: [string, (r: ReturnType<typeof validRates>) => unknown][] = [
    ["non-object input", () => null],
    [
      "an option that applies to an unknown room",
      (r) => ({
        ...r,
        options: [{ ...r.options[0], appliesTo: ["garage"] }],
      }),
    ],
    [
      "duplicate room ids",
      (r) => ({ ...r, roomTypes: [r.roomTypes[0], r.roomTypes[0]] }),
    ],
    ["duplicate tier ids", (r) => ({ ...r, tiers: [r.tiers[0], r.tiers[0]] })],
    [
      "a default sqft outside the range",
      (r) => ({ ...r, sqft: { min: 30, max: 1500, default: 2000 } }),
    ],
    [
      "a range whose min is not below its max",
      (r) => ({ ...r, sqft: { min: 100, max: 100, default: 100 } }),
    ],
    [
      "a non-positive rate",
      (r) => ({
        ...r,
        roomTypes: [{ ...r.roomTypes[0], basePerSqft: 0 }, r.roomTypes[1]],
      }),
    ],
    [
      "a missing label",
      (r) => ({
        ...r,
        tiers: [{ id: "essential", multiplier: 1 }, r.tiers[1]],
      }),
    ],
  ];
  for (const [name, mutate] of bad) {
    it(`rejects ${name}`, async () => {
      const { parseEstimateRates } = await loadParsers();
      expect(() => parseEstimateRates(mutate(validRates()))).toThrow();
    });
  }
});

const validPair = (id: string) => ({
  id,
  title: "Ashgrove kitchen",
  room: "Kitchen",
  summary: "An enclosed kitchen opened to the dining room.",
  before: img(`${id}-before`),
  after: img(`${id}-after`),
});

describe("parseBeforeAfterPairs", () => {
  it("accepts exactly two pairs", async () => {
    const { parseBeforeAfterPairs } = await loadParsers();
    expect(
      parseBeforeAfterPairs([validPair("one"), validPair("two")]),
    ).toHaveLength(2);
  });

  it("rejects one pair, three pairs, duplicate ids and non-arrays", async () => {
    const { parseBeforeAfterPairs } = await loadParsers();
    expect(() => parseBeforeAfterPairs([validPair("one")])).toThrow();
    expect(() =>
      parseBeforeAfterPairs([
        validPair("one"),
        validPair("two"),
        validPair("three"),
      ]),
    ).toThrow();
    expect(() =>
      parseBeforeAfterPairs([validPair("one"), validPair("one")]),
    ).toThrow();
    expect(() => parseBeforeAfterPairs({})).toThrow();
  });

  it("rejects a pair with a missing after image", async () => {
    const { parseBeforeAfterPairs } = await loadParsers();
    const broken: Record<string, unknown> = validPair("two");
    delete broken.after;
    expect(() => parseBeforeAfterPairs([validPair("one"), broken])).toThrow();
  });
});

const tab = (id: string, label: string, n: number, offset = 0) => ({
  id,
  label,
  items: Array.from({ length: n }, (_, i) => ({
    id: `${id}-${i + 1 + offset}`,
    caption: `${label} ${i + 1}`,
    image: img(`gallery-${id}-0${i + 1}`),
  })),
});

const validGallery = () => [
  tab("kitchens", "Kitchens", 2),
  tab("bathrooms", "Bathrooms", 1),
  tab("inspiration", "Inspiration", 1),
];

describe("parseGallery", () => {
  it("accepts the three tabs with 4 items in total", async () => {
    const { parseGallery } = await loadParsers();
    expect(parseGallery(validGallery())).toHaveLength(3);
  });

  const bad: [string, () => unknown][] = [
    [
      "tabs in the wrong order",
      () => {
        const g = validGallery();
        return [g[1], g[0], g[2]];
      },
    ],
    ["a missing tab", () => validGallery().slice(0, 2)],
    [
      "a wrong label",
      () => {
        const g = validGallery();
        g[0] = { ...g[0], label: "Kitchen" };
        return g;
      },
    ],
    [
      "an empty tab",
      () => {
        const g = validGallery();
        g[1] = { ...g[1], items: [] };
        return g;
      },
    ],
    [
      "5 items in total",
      () => [
        tab("kitchens", "Kitchens", 3),
        tab("bathrooms", "Bathrooms", 1),
        tab("inspiration", "Inspiration", 1),
      ],
    ],
    [
      "3 items in total",
      () => [
        tab("kitchens", "Kitchens", 1),
        tab("bathrooms", "Bathrooms", 1),
        tab("inspiration", "Inspiration", 1),
      ],
    ],
    [
      "duplicate item ids",
      () => {
        const g = validGallery();
        g[1] = {
          ...g[1],
          items: [{ ...g[1].items[0], id: g[0].items[0].id }],
        };
        return g;
      },
    ],
    [
      "an item without alt text",
      () => {
        const g = validGallery();
        g[0].items[0] = {
          ...g[0].items[0],
          image: { ...g[0].items[0].image, alt: "" },
        };
        return g;
      },
    ],
  ];
  for (const [name, make] of bad) {
    it(`rejects ${name}`, async () => {
      const { parseGallery } = await loadParsers();
      expect(() => parseGallery(make())).toThrow();
    });
  }
});

const validHome = (headline: string[]) => ({
  hero: {
    eyebrow: "Design-led renovation",
    headline,
    subhead: "Kitchens and baths, drawn and built by one team.",
    image: img("hero"),
  },
});

describe("parseMarrowHome", () => {
  it("accepts 2 or 3 headline lines of at most 16 characters", async () => {
    const { parseMarrowHome } = await loadParsers();
    expect(() =>
      parseMarrowHome(validHome(["Rooms drawn", "to be lived in"])),
    ).not.toThrow();
    expect(() =>
      parseMarrowHome(validHome(["Rooms drawn", "to be", "lived in"])),
    ).not.toThrow();
    expect(() =>
      parseMarrowHome(validHome(["x".repeat(16), "y".repeat(16)])),
    ).not.toThrow();
  });

  it("rejects 1 or 4 headline lines", async () => {
    const { parseMarrowHome } = await loadParsers();
    expect(() => parseMarrowHome(validHome(["Just one"]))).toThrow();
    expect(() => parseMarrowHome(validHome(["a", "b", "c", "d"]))).toThrow();
  });

  it("rejects a headline line over 16 characters", async () => {
    const { parseMarrowHome } = await loadParsers();
    expect(() =>
      parseMarrowHome(validHome(["Rooms drawn", "x".repeat(17)])),
    ).toThrow();
  });

  it("rejects a hero without an image", async () => {
    const { parseMarrowHome } = await loadParsers();
    const raw = validHome(["Rooms drawn", "to be lived in"]);
    const broken = { hero: { ...raw.hero, image: undefined } };
    expect(() => parseMarrowHome(broken)).toThrow();
  });
});
