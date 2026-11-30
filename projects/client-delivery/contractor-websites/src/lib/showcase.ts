import { SITE_ORDER } from "./sites";
import type { ImageRef, ShowcaseCard, SiteId, SiteTypeTag } from "./types";

const TYPE_TAGS: readonly SiteTypeTag[] = [
  "Personal portfolio",
  "Company website",
];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function nonEmptyString(v: unknown, field: string): string {
  if (typeof v !== "string" || v.trim() === "") {
    throw new Error(`Showcase card: ${field} must be a non-empty string`);
  }
  return v;
}

function parseHero(v: unknown, field: string): ImageRef {
  if (!isRecord(v))
    throw new Error(`Showcase card: ${field} must be an object`);
  return {
    src: nonEmptyString(v.src, `${field}.src`),
    alt: nonEmptyString(v.alt, `${field}.alt`),
    credit: nonEmptyString(v.credit, `${field}.credit`),
  };
}

export function parseShowcaseCards(raw: unknown): ShowcaseCard[] {
  if (!Array.isArray(raw)) throw new Error("Showcase cards: expected an array");
  if (raw.length !== SITE_ORDER.length) {
    throw new Error(
      `Showcase cards: expected ${SITE_ORDER.length} cards, got ${raw.length}`,
    );
  }
  const seen = new Set<string>();
  return raw.map((item: unknown, i): ShowcaseCard => {
    const at = `cards[${i}]`;
    if (!isRecord(item))
      throw new Error(`Showcase card: ${at} must be an object`);
    const site = item.site;
    if (
      typeof site !== "string" ||
      !(SITE_ORDER as readonly string[]).includes(site)
    ) {
      throw new Error(`Showcase card: ${at}.site is not a known site`);
    }
    if (seen.has(site))
      throw new Error(`Showcase card: ${at}.site is a duplicate`);
    seen.add(site);
    if (site !== SITE_ORDER[i]) {
      throw new Error(
        `Showcase card: ${at}.site must be "${SITE_ORDER[i]}" (build order)`,
      );
    }
    const typeTag = item.typeTag;
    if (!TYPE_TAGS.includes(typeTag as SiteTypeTag)) {
      throw new Error(`Showcase card: ${at}.typeTag is invalid`);
    }
    const features = item.features;
    if (!Array.isArray(features) || features.length !== 3) {
      throw new Error(
        `Showcase card: ${at}.features must have exactly 3 entries`,
      );
    }
    const card: ShowcaseCard = {
      site: site as SiteId,
      brand: nonEmptyString(item.brand, `${at}.brand`),
      typeTag: typeTag as SiteTypeTag,
      styleName: nonEmptyString(item.styleName, `${at}.styleName`),
      features: features.map((f: unknown, j) =>
        nonEmptyString(f, `${at}.features[${j}]`),
      ),
    };
    if (item.hero !== undefined) card.hero = parseHero(item.hero, `${at}.hero`);
    return card;
  });
}
