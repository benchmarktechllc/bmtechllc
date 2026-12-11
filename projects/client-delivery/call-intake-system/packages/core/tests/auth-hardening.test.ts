import { describe, expect, it } from "vitest";
import { createStaffAuth } from "../src/auth";
import type { Db } from "../src/db";
import { loadWebEnv } from "../src/env";

// Options only: nothing here touches a database.
const make = (baseURL: string, trustedOrigins?: string[]) =>
  createStaffAuth({} as Db, {
    secret: "test-secret-test-secret-test-secret-0",
    baseURL,
    trustedOrigins,
  });

describe("staff auth hardening", () => {
  it("leaves Better Auth's own limiter off (the web route limits sign-in instead) and reads the client IP from cf-connecting-ip", async () => {
    const ctx = await make("https://example-tunnel.trycloudflare.com").$context;
    expect(ctx.rateLimit.enabled).toBe(false);
    expect(ctx.options.advanced?.ipAddress?.ipAddressHeaders).toEqual(["cf-connecting-ip"]);
  });

  it("trusts the base URL's origin plus the extra origins, nothing wider", async () => {
    const ctx = await make("https://example-tunnel.trycloudflare.com", ["http://localhost:3000"])
      .$context;
    expect(ctx.trustedOrigins).toEqual(
      expect.arrayContaining(["https://example-tunnel.trycloudflare.com", "http://localhost:3000"]),
    );
    expect(ctx.trustedOrigins.some((o) => o.includes("*"))).toBe(false);
  });

  it("disables the endpoints staff don't use", async () => {
    const ctx = await make("http://localhost:3000").$context;
    for (const p of [
      "/sign-up/email",
      "/request-password-reset",
      "/reset-password",
      "/change-email",
      "/delete-user",
    ]) {
      expect(ctx.options.disabledPaths).toContain(p);
    }
    expect(ctx.options.disabledPaths).not.toContain("/change-password");
    expect(ctx.options.disabledPaths).not.toContain("/sign-in/email");
  });
});

describe("localhost defaults (Fanuel's local setup)", () => {
  const secret = "test-secret-test-secret-test-secret-0";

  it("resolves the dashboard address to http://localhost:3000 when nothing is set", () => {
    const env = loadWebEnv({
      DATABASE_URL: "postgres://x@localhost/x",
      BETTER_AUTH_SECRET: secret,
    });
    expect(env.BETTER_AUTH_URL).toBe("http://localhost:3000");
    expect(
      loadWebEnv({
        DATABASE_URL: "postgres://x@localhost/x",
        BETTER_AUTH_SECRET: secret,
        BETTER_AUTH_URL: "",
      }).BETTER_AUTH_URL,
    ).toBe("http://localhost:3000");
  });

  it("does not make session cookies Secure-only on http://localhost, even in production", async () => {
    const prev = process.env.NODE_ENV;
    try {
      for (const nodeEnv of ["development", "production"]) {
        process.env.NODE_ENV = nodeEnv;
        const ctx = await make("http://localhost:3000").$context;
        const cookie = ctx.authCookies.sessionToken;
        expect(cookie.name).toBe("better-auth.session_token");
        expect(cookie.attributes.secure).toBeFalsy();
      }
    } finally {
      process.env.NODE_ENV = prev;
    }
  });

  it("uses Secure, __Secure- cookies only when the address is https", async () => {
    const ctx = await make("https://example-tunnel.trycloudflare.com").$context;
    expect(ctx.authCookies.sessionToken.name).toBe("__Secure-better-auth.session_token");
    expect(ctx.authCookies.sessionToken.attributes.secure).toBe(true);
  });

  it("trusts both localhost names whatever the base URL is", async () => {
    const ctx = await make("http://localhost:3000", [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
    ]).$context;
    expect(ctx.trustedOrigins).toEqual(
      expect.arrayContaining(["http://localhost:3000", "http://127.0.0.1:3000"]),
    );
  });
});
