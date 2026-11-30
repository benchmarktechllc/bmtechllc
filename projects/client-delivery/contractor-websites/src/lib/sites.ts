import type { SiteId } from "./types";

/** Build order of the five sites. */
export const SITE_ORDER = [
  "vance",
  "halvorsen",
  "marrow",
  "brightframe",
  "cinderwell",
] as const satisfies readonly SiteId[];
