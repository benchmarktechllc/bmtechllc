import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { hstsHeader } from "./lib/hsts";
import { isPublicPath } from "./lib/public-paths";

/**
 * First line only: a request with no session cookie goes straight to sign-in.
 * Each page and action still checks the session itself (`requireStaff`), so a
 * made-up cookie gets no further.
 */
export function proxy(request: NextRequest) {
  const response = route(request);
  const hsts = hstsHeader({
    url: request.url,
    forwardedProto: request.headers.get("x-forwarded-proto"),
  });
  if (hsts) response.headers.set("Strict-Transport-Security", hsts);
  return response;
}

function route(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname) || getSessionCookie(request)) return NextResponse.next();
  const url = new URL("/sign-in", request.url);
  if (pathname !== "/") url.searchParams.set("next", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except Next's own assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
