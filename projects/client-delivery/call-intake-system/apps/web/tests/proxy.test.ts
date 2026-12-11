import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { safeNext } from "../lib/public-paths";
import { proxy } from "../proxy";
import { pageRoutes } from "./routes";

const BASE = "http://localhost:3000";
const staffPages = pageRoutes().filter((p) => p !== "/sign-in");

describe("proxy: signed-out requests", () => {
  it("finds the staff pages", () => {
    expect(staffPages).toEqual(
      expect.arrayContaining(["/", "/calls", "/calls/00000000-0000-4000-8000-000000000000"]),
    );
  });

  it.each(staffPages)("redirects %s to sign-in", (path) => {
    for (const method of ["GET", "POST"]) {
      const res = proxy(new NextRequest(`${BASE}${path}`, { method }));
      expect(res.status).toBe(307);
      const location = new URL(res.headers.get("location")!);
      expect(location.pathname).toBe("/sign-in");
      if (path !== "/") expect(location.searchParams.get("next")).toBe(path);
    }
  });

  it("lets sign-in and the auth API through", () => {
    for (const path of [
      "/sign-in",
      "/robots.txt",
      "/api/auth/sign-in/email",
      "/api/auth/get-session",
    ]) {
      const res = proxy(new NextRequest(`${BASE}${path}`));
      expect(res.headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("passes a request with a session cookie on to the page's own check", () => {
    const res = proxy(
      new NextRequest(`${BASE}/calls`, { headers: { cookie: "better-auth.session_token=x.y" } }),
    );
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("safeNext", () => {
  it("keeps same-site paths and drops everything else", () => {
    expect(safeNext("/calls/abc?x=1")).toBe("/calls/abc?x=1");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext(null)).toBe("/");
  });
});

describe("HSTS", () => {
  const hsts = (res: Response) => res.headers.get("strict-transport-security");

  it("is not sent on plain http://localhost, signed in or out", () => {
    for (const path of ["/sign-in", "/calls", "/robots.txt"]) {
      expect(hsts(proxy(new NextRequest(`http://localhost:3000${path}`)))).toBeNull();
      expect(hsts(proxy(new NextRequest(`http://127.0.0.1:3000${path}`)))).toBeNull();
    }
    const withCookie = new NextRequest("http://localhost:3000/calls", {
      headers: { cookie: "better-auth.session_token=x.y" },
    });
    expect(hsts(proxy(withCookie))).toBeNull();
  });

  it("is not sent when the tunnel says the request was http", () => {
    const req = new NextRequest("http://localhost:3000/sign-in", {
      headers: { "x-forwarded-proto": "http" },
    });
    expect(hsts(proxy(req))).toBeNull();
  });

  it("is sent, without includeSubDomains, for requests that came in over https", () => {
    const viaTunnel = new NextRequest("http://web:3000/sign-in", {
      headers: { "x-forwarded-proto": "https" },
    });
    expect(hsts(proxy(viaTunnel))).toMatch(/^max-age=\d{7,}$/);
    expect(hsts(proxy(new NextRequest("https://example-tunnel.trycloudflare.com/calls")))).toMatch(
      /^max-age=/,
    );
  });
});
