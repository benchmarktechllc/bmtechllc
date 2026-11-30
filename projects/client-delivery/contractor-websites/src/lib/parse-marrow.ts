import { arr, parseImage, rec, str, uniqueIds } from "./parse";
import type {
  BeforeAfterPair,
  EstimateRates,
  GalleryItem,
  GalleryTab,
  GalleryTabId,
  MarrowHome,
} from "./types";

function positive(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) {
    throw new Error(`${field} must be a positive number`);
  }
  return v;
}

function wholeNumber(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new Error(`${field} must be an integer`);
  }
  return v;
}

export function parseEstimateRates(raw: unknown): EstimateRates {
  const o = rec(raw, "EstimateRates");
  const roomTypes = uniqueIds(
    arr(o.roomTypes, "roomTypes").map((r, i) => {
      const at = `roomTypes[${i}]`;
      const x = rec(r, at);
      return {
        id: str(x.id, `${at}.id`),
        label: str(x.label, `${at}.label`),
        basePerSqft: positive(x.basePerSqft, `${at}.basePerSqft`),
      };
    }),
    "roomTypes",
  );
  const tiers = uniqueIds(
    arr(o.tiers, "tiers").map((r, i) => {
      const at = `tiers[${i}]`;
      const x = rec(r, at);
      return {
        id: str(x.id, `${at}.id`),
        label: str(x.label, `${at}.label`),
        multiplier: positive(x.multiplier, `${at}.multiplier`),
      };
    }),
    "tiers",
  );
  const roomIds = new Set(roomTypes.map((r) => r.id));
  const options = uniqueIds(
    arr(o.options, "options").map((r, i) => {
      const at = `options[${i}]`;
      const x = rec(r, at);
      const appliesTo = arr(x.appliesTo, `${at}.appliesTo`).map((room, j) =>
        str(room, `${at}.appliesTo[${j}]`),
      );
      if (appliesTo.length === 0) {
        throw new Error(`${at}.appliesTo needs at least 1 room`);
      }
      for (const room of appliesTo) {
        if (!roomIds.has(room)) {
          throw new Error(`${at}.appliesTo: unknown room "${room}"`);
        }
      }
      return {
        id: str(x.id, `${at}.id`),
        label: str(x.label, `${at}.label`),
        flat: positive(x.flat, `${at}.flat`),
        appliesTo,
      };
    }),
    "options",
  );
  if (roomTypes.length === 0) throw new Error("roomTypes must not be empty");
  if (tiers.length === 0) throw new Error("tiers must not be empty");
  const s = rec(o.sqft, "sqft");
  const sqft = {
    min: wholeNumber(s.min, "sqft.min"),
    max: wholeNumber(s.max, "sqft.max"),
    default: wholeNumber(s.default, "sqft.default"),
  };
  if (sqft.min < 1 || sqft.min >= sqft.max) {
    throw new Error("sqft.min must be at least 1 and below sqft.max");
  }
  if (sqft.default < sqft.min || sqft.default > sqft.max) {
    throw new Error("sqft.default must be within min and max");
  }
  return { roomTypes, tiers, options, sqft };
}

export function parseBeforeAfterPairs(raw: unknown): BeforeAfterPair[] {
  const list = arr(raw, "BeforeAfter");
  if (list.length !== 2) throw new Error("BeforeAfter needs exactly 2 pairs");
  const pairs = list.map((item, i): BeforeAfterPair => {
    const at = `beforeAfter[${i}]`;
    const o = rec(item, at);
    return {
      id: str(o.id, `${at}.id`),
      title: str(o.title, `${at}.title`),
      room: str(o.room, `${at}.room`),
      summary: str(o.summary, `${at}.summary`),
      before: parseImage(o.before, `${at}.before`),
      after: parseImage(o.after, `${at}.after`),
    };
  });
  return uniqueIds(pairs, "BeforeAfter");
}

const TABS: { id: GalleryTabId; label: string }[] = [
  { id: "kitchens", label: "Kitchens" },
  { id: "bathrooms", label: "Bathrooms" },
  { id: "inspiration", label: "Inspiration" },
];

export function parseGallery(raw: unknown): GalleryTab[] {
  const list = arr(raw, "Gallery");
  if (list.length !== TABS.length) {
    throw new Error(
      "Gallery needs exactly the Kitchens, Bathrooms and Inspiration tabs",
    );
  }
  const tabs = list.map((item, i): GalleryTab => {
    const at = `gallery[${i}]`;
    const o = rec(item, at);
    const want = TABS[i];
    if (o.id !== want.id) throw new Error(`${at}.id must be "${want.id}"`);
    if (o.label !== want.label) {
      throw new Error(`${at}.label must be "${want.label}"`);
    }
    const items = arr(o.items, `${at}.items`).map((it, j): GalleryItem => {
      const p = `${at}.items[${j}]`;
      const r = rec(it, p);
      return {
        id: str(r.id, `${p}.id`),
        caption: str(r.caption, `${p}.caption`),
        image: parseImage(r.image, `${p}.image`),
      };
    });
    if (items.length < 1) throw new Error(`${at} needs at least 1 item`);
    return { id: want.id, label: want.label, items };
  });
  const all = tabs.flatMap((t) => t.items);
  if (all.length !== 4)
    throw new Error("Gallery needs exactly 4 items in total");
  uniqueIds(all, "Gallery items");
  return tabs;
}

export function parseMarrowHome(raw: unknown): MarrowHome {
  const o = rec(raw, "Home");
  const hero = rec(o.hero, "hero");
  const headline = arr(hero.headline, "hero.headline").map((l, i) =>
    str(l, `hero.headline[${i}]`),
  );
  if (headline.length < 2 || headline.length > 3) {
    throw new Error("hero.headline must be 2 or 3 lines");
  }
  headline.forEach((line, i) => {
    if (line.length > 16) {
      throw new Error(`hero.headline[${i}] must be at most 16 characters`);
    }
  });
  return {
    hero: {
      eyebrow: str(hero.eyebrow, "hero.eyebrow"),
      headline,
      subhead: str(hero.subhead, "hero.subhead"),
      image: parseImage(hero.image, "hero.image"),
    },
  };
}
