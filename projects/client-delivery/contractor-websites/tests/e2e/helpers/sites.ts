export type SiteId =
  "vance" | "halvorsen" | "marrow" | "brightframe" | "cinderwell";

export interface SiteInfo {
  id: SiteId;
  path: string;
  brand: string;
  styleName: string;
  radiusPx: number;
  /** Lowercase letters-only keys, matched against computed font-family (also stripped). */
  displayFont: string;
  bodyFont: string;
}

/** Build order (docs/SPEC.md section 6 / 3.0). */
export const SITES: SiteInfo[] = [
  {
    id: "vance",
    path: "/vance",
    brand: "Teodor Vance, Builder",
    styleName: "Bold craftsman",
    radiusPx: 0,
    displayFont: "oswald",
    bodyFont: "publicsans",
  },
  {
    id: "halvorsen",
    path: "/halvorsen",
    brand: "Halvorsen Pierce Construction",
    styleName: "Editorial corporate",
    radiusPx: 0,
    displayFont: "playfairdisplay",
    bodyFont: "hankengrotesk",
  },
  {
    id: "marrow",
    path: "/marrow",
    brand: "Atelier Marrow Renovation",
    styleName: "Architectural modern",
    radiusPx: 0,
    displayFont: "poppins",
    bodyFont: "opensans",
  },
  {
    id: "brightframe",
    path: "/brightframe",
    brand: "BrightFrame Build",
    styleName: "Modern, technology-driven",
    radiusPx: 16,
    displayFont: "spacegrotesk",
    bodyFont: "inter",
  },
  {
    id: "cinderwell",
    path: "/cinderwell",
    brand: "Cinderwell Contracting",
    styleName: "Industrial bold",
    radiusPx: 4,
    displayFont: "barlowcondensed",
    bodyFont: "barlow",
  },
];

export const TOKENS = [
  "--bg",
  "--surface",
  "--fg",
  "--muted",
  "--border",
  "--accent",
  "--accent-fg",
  "--danger",
  "--success",
  "--font-display",
  "--font-body",
  "--radius",
  "--shadow",
  "--motion-ms",
] as const;

export interface RouteInfo {
  name: string;
  path: string;
  /** Present for site routes. */
  site?: SiteInfo;
}

export const ROUTES: RouteInfo[] = [
  { name: "showcase", path: "/" },
  ...SITES.map((s) => ({ name: s.id, path: s.path, site: s })),
];

/** Slice 1: extra Teodor Vance routes. */
export const VANCE_ROUTES: RouteInfo[] = [
  { name: "vance-book", path: "/vance/book", site: SITES[0] },
  { name: "vance-print", path: "/vance/portfolio/print", site: SITES[0] },
];

/** Slice 2: extra Halvorsen Pierce routes. */
export const HALVORSEN_ROUTES: RouteInfo[] = [
  { name: "halvorsen-projects", path: "/halvorsen/projects", site: SITES[1] },
  {
    name: "halvorsen-case-kestrel",
    path: "/halvorsen/case-studies/kestrel-point-medical-pavilion",
    site: SITES[1],
  },
  {
    name: "halvorsen-case-meridian",
    path: "/halvorsen/case-studies/meridian-hall-office-retrofit",
    site: SITES[1],
  },
  { name: "halvorsen-rfp", path: "/halvorsen/rfp", site: SITES[1] },
  {
    name: "halvorsen-subcontractors",
    path: "/halvorsen/subcontractors",
    site: SITES[1],
  },
];

/** Slice 3: extra Atelier Marrow routes. */
export const MARROW_ROUTES: RouteInfo[] = [
  { name: "marrow-estimate", path: "/marrow/estimate", site: SITES[2] },
  { name: "marrow-consult", path: "/marrow/consult", site: SITES[2] },
];

/** Every page covered by the cross-cutting route, a11y and mobile specs. */
export const PAGES: RouteInfo[] = [
  ...ROUTES,
  ...VANCE_ROUTES,
  ...HALVORSEN_ROUTES,
  ...MARROW_ROUTES,
];

/** Lowercase, letters only: "Instrument Serif", "instrument-serif" -> "instrumentserif". */
export function fontKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z]/g, "");
}
