import type { Variant } from "../../variant-path";

export const loadInter = () => import("./inter");
export const loadNewsreader = () => import("./newsreader");
export const loadJetBrainsMono = () => import("./jetbrains-mono");
export const loadPlusJakartaSans = () => import("./plus-jakarta-sans");

/** Fonts per variant, as named in each variant's tokens.css. Self-hosted, no CDN. */
export function loadFonts(variant: Variant): Promise<unknown[]> {
  switch (variant) {
    case "a": return Promise.all([loadInter(), loadNewsreader()]);
    case "b": return Promise.all([loadInter(), loadJetBrainsMono()]);
    default: return Promise.all([loadInter(), loadPlusJakartaSans()]);
  }
}
