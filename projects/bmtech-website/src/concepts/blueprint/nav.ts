export interface BlueprintNavItem {
  /** Root-relative href without the base path; next/link adds the base path. */
  href: string;
  label: string;
  /** Document-style section number shown beside the label. */
  section: string;
}

export const blueprintNav: readonly BlueprintNavItem[] = [
  { href: "/blueprint", label: "Overview", section: "01" },
  { href: "/blueprint/catalog", label: "Catalog", section: "02" },
  { href: "/blueprint/method", label: "Method", section: "03" },
  { href: "/blueprint/work", label: "Work", section: "04" },
  { href: "/blueprint/insights", label: "Insights", section: "05" },
  { href: "/blueprint/assess", label: "Assess", section: "06" },
];

const trim = (p: string) => p.replace(/\/+$/, "") || "/";

/**
 * Whether `href` is the current page. `pathname` comes from usePathname(), which
 * excludes the base path; a trailing slash (trailingSlash export) is ignored.
 */
export function isCurrentPath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  const p = trim(pathname);
  const h = trim(href);
  if (p === h) return true;
  return h !== "/blueprint" && p.startsWith(`${h}/`);
}
