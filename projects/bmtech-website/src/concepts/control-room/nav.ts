export interface ControlRoomNavItem {
  /** Root-relative href without the base path; next/link adds the base path. */
  href: string;
  label: string;
  /** False until the page is built; unavailable links lead to the Control Room 404. No shell link is prefetched. */
  available: boolean;
}

export const controlRoomNav: readonly ControlRoomNavItem[] = [
  { href: "/control-room", label: "Overview", available: true },
  { href: "/control-room/agents", label: "Agents", available: true },
  { href: "/control-room/missions", label: "Missions", available: false },
  { href: "/control-room/protocol", label: "Protocol", available: false },
  { href: "/control-room/intel", label: "Intel", available: false },
  { href: "/control-room/deploy", label: "Deploy", available: false },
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
  return h !== "/control-room" && p.startsWith(`${h}/`);
}
