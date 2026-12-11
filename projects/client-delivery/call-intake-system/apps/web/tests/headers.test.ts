import { describe, expect, it } from "vitest";
import config from "../next.config";
import robots from "../app/robots";
import { isPublicPath } from "../lib/public-paths";
import { checkNewPassword } from "../lib/password";

describe("security headers", () => {
  it("sends the headers on every path", async () => {
    const rules = await config.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0]!.source).toBe("/:path*");
    const h = Object.fromEntries(rules[0]!.headers.map((x) => [x.key.toLowerCase(), x.value]));
    expect(h["strict-transport-security"]).toMatch(/max-age=\d{7,}/);
    // The quick-tunnel host is a shared domain: never claim its subdomains.
    expect(h["strict-transport-security"]).not.toMatch(/includeSubDomains|preload/i);
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("object-src 'none'");
    expect(h["content-security-policy"]).toContain("base-uri 'self'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-robots-tag"]).toMatch(/noindex/);
    expect(h["referrer-policy"]).toBe("no-referrer");
  });
});

describe("robots", () => {
  it("disallows everything and is reachable signed out", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(isPublicPath("/robots.txt")).toBe(true);
  });
});

describe("checkNewPassword", () => {
  it("accepts a good change", () => {
    expect(
      checkNewPassword({
        current: "old-password-123",
        next: "new-password-456",
        confirm: "new-password-456",
      }),
    ).toBeNull();
  });
  it("rejects missing fields, short, mismatched and unchanged passwords", () => {
    expect(
      checkNewPassword({ current: "", next: "new-password-456", confirm: "new-password-456" }),
    ).toMatch(/current/i);
    expect(
      checkNewPassword({ current: "old-password-123", next: "short", confirm: "short" }),
    ).toMatch(/at least 12/);
    expect(
      checkNewPassword({
        current: "old-password-123",
        next: "new-password-456",
        confirm: "other-password-1",
      }),
    ).toMatch(/match/i);
    expect(
      checkNewPassword({
        current: "old-password-123",
        next: "old-password-123",
        confirm: "old-password-123",
      }),
    ).toMatch(/different/i);
  });
});
