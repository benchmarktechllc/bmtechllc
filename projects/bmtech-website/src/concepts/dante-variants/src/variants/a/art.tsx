/** Hero and industry art, in the Guided Advisor style: C's line drawings, copied into public/a/ (base-path safe). */
const artBase = `${import.meta.env.BASE_URL}a/`;

export const HERO_ART = { src: `${artBase}hero-neutral.svg`, alt: "Line drawing of three linked process cards, one with a check mark" };

const INDUSTRY_ALT: Record<string, string> = {
  construction: "Line drawing of a crane beside a building frame and a site gate",
  "professional-services": "Line drawing of two overlapping documents with a check mark",
  "back-office": "Line drawing of a filing tray and an invoice with an approval stamp",
};

/** 4:3 framed drawing for an industry. Decorative inside a labelled card (alt=""), described on the detail page. */
export function IndustryArt({ slug, decorative = true, eager = false }: { slug: string; decorative?: boolean; eager?: boolean }) {
  const src = INDUSTRY_ALT[slug] ? `${artBase}hero-${slug}.svg` : HERO_ART.src;
  return (
    <div className="a-frame">
      <img src={src} alt={decorative ? "" : INDUSTRY_ALT[slug] ?? HERO_ART.alt} width={960} height={720} loading={eager ? undefined : "lazy"} />
    </div>
  );
}
