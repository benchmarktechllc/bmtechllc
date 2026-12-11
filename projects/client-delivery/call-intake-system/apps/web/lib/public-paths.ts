/** Paths reachable without signing in. Everything else needs a staff session. */
export function isPublicPath(pathname: string): boolean {
  return pathname === "/sign-in" || pathname === "/robots.txt" || pathname.startsWith("/api/auth/");
}

/** Only same-site paths, so the sign-in page can't be used to redirect elsewhere. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}
