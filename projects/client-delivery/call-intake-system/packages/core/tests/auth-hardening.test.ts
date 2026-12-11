import { describe, expect, it } from "vitest";
import { createStaffAuth } from "../src/auth";
import type { Db } from "../src/db";

// Options only: nothing here touches a database.
const make = (baseURL: string, trustedOrigins?: string[]) =>
  createStaffAuth({} as Db, {
    secret: "test-secret-test-secret-test-secret-0",
    baseURL,
    trustedOrigins,
  });

describe("staff auth hardening", () => {
  it("turns the built-in rate limiter on and reads the client IP from cf-connecting-ip", async () => {
    const ctx = await make("https://example-tunnel.trycloudflare.com").$context;
    expect(ctx.rateLimit.enabled).toBe(true);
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
