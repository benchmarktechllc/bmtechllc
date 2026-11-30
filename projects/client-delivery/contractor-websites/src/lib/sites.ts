import type { SiteId } from "./types";

/** Build order of the five sites. */
export const SITE_ORDER = [
  "vance",
  "halvorsen",
  "marrow",
  "brightframe",
  "cinderwell",
] as const satisfies readonly SiteId[];

export function isSiteId(v: unknown): v is SiteId {
  return typeof v === "string" && (SITE_ORDER as readonly string[]).includes(v);
}
