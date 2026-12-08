// Photo-led art for variant B, borrowed from the Guided Advisor language. Base-path-safe URLs:
// the shared brand images live in public/brand/, the industry line art in public/c/.
import { loadPlusJakartaSans } from "../../shared-ui/fonts";

const BASE = import.meta.env.BASE_URL;

export const heroPhoto = {
  src: `${BASE}brand/bmtech-workflow-hero.webp`, width: 1448, height: 1086,
  alt: "Paper-craft illustration: loose documents and tangled lines from an inbox are sorted into a clean row of five steps.",
};

export const handoverPhoto = {
  src: `${BASE}brand/bmtech-system-handover.webp`, width: 1536, height: 1024,
  alt: "Paper-craft illustration: an open folder holding workflow cards and a key.",
};

const IND_ALT: Record<string, string> = {
  construction: "Line drawing of a crane beside a building frame and a site gate",
  "professional-services": "Line drawing of two overlapping documents with a check mark",
  "back-office": "Line drawing of a filing tray and an invoice with an approval stamp",
};

export const industryArt = (slug: string) => ({
  src: `${BASE}c/hero-${IND_ALT[slug] ? slug : "neutral"}.svg`, width: 960, height: 720,
  alt: IND_ALT[slug] ?? "Line drawing of three linked process cards, one with a check mark",
});

/** The display face (Plus Jakarta Sans) is self-hosted; main.tsx loads only Inter for B, so B asks for it once. */
let displayFontRequested = false;
export function useDisplayFont() {
  if (displayFontRequested) return;
  displayFontRequested = true;
  void loadPlusJakartaSans();
}
