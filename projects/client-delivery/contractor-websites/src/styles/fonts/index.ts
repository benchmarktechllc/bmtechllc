import type { SiteId } from "@/lib/types";
import { brightframeFonts } from "./brightframe";
import { cinderwellFonts } from "./cinderwell";
import { halvorsenFonts } from "./halvorsen";
import { marrowFonts } from "./marrow";
import { vanceFonts } from "./vance";

/** All five sites' font classes. Only the showcase should import this; site layouts import their own module. */
export const allSiteFonts: Record<SiteId, string> = {
  vance: vanceFonts,
  halvorsen: halvorsenFonts,
  marrow: marrowFonts,
  brightframe: brightframeFonts,
  cinderwell: cinderwellFonts,
};
