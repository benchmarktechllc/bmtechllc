import { describe, expect, it } from "vitest";
import { FailureLimiter } from "../lib/rate-limit";
import { clientIp, SignInGuard } from "../lib/sign-in-guard";

const MIN = 60_000;

describe("FailureLimiter", () => {
  it("blocks a key after its limit of failures, until the window ends", () => {
    let t = 0;
    const l = new FailureLimiter({ limit: 3, windowMs: 10 * MIN, now: () => t });
    for (let i = 0; i < 2; i++) l.record("a");
    expect(l.check("a").blocked).toBe(false);
    l.record("a");
    const blocked = l.check("a");
    expect(blocked.blocked).toBe(true);
    expect(blocked.retryAfterSeconds).toBe(600);
    expect(l.check("b").blocked).toBe(false);
    t = 10 * MIN + 1;
    expect(l.check("a").blocked).toBe(false);
  });

  it("reset clears a key", () => {
    const l = new FailureLimiter({ limit: 1, windowMs: MIN });
    l.record("a");
    expect(l.check("a").blocked).toBe(true);
    l.reset("a");
    expect(l.check("a").blocked).toBe(false);
  });

  it("stays bounded when many different keys fail", () => {
    const l = new FailureLimiter({ limit: 5, windowMs: MIN, maxKeys: 100 });
    for (let i = 0; i < 1000; i++) l.record(`k${i}`);
    expect(l.size).toBeLessThanOrEqual(100);
  });
});

describe("clientIp", () => {
  it("reads cf-connecting-ip only", () => {
    expect(clientIp(new Headers({ "cf-connecting-ip": "203.0.113.9" }))).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBeNull();
    expect(clientIp(new Headers())).toBeNull();
  });
});

describe("SignInGuard", () => {
  const guard = () => new SignInGuard();

  it("never limits localhost sign-in (no cf-connecting-ip): it behaves as before the public link", () => {
    const g = guard();
    for (let i = 0; i < 50; i++) g.fail("ann@example.test", null);
    expect(g.check("ann@example.test", null).blocked).toBe(false);
    expect(g.check("ann@example.test", "203.0.113.1").blocked).toBe(false);
  });

  it("blocks the sixth try for one email, even from a new address", () => {
    const g = guard();
    for (let i = 0; i < 5; i++) {
      expect(g.check("Ann@Example.test", `203.0.113.${i}`).blocked).toBe(false);
      g.fail("Ann@Example.test", `203.0.113.${i}`);
    }
    expect(g.check("ann@example.test", "203.0.113.99").blocked).toBe(true);
    expect(g.check("bob@example.test", "203.0.113.99").blocked).toBe(false);
  });

  it("blocks an address after 20 failures across different emails", () => {
    const g = guard();
    for (let i = 0; i < 20; i++) g.fail(`u${i}@example.test`, "203.0.113.7");
    expect(g.check("fresh@example.test", "203.0.113.7").blocked).toBe(true);
    expect(g.check("fresh@example.test", "203.0.113.8").blocked).toBe(false);
  });

  it("a good sign-in clears that email's failures", () => {
    const g = guard();
    for (let i = 0; i < 4; i++) g.fail("ann@example.test", "203.0.113.1");
    g.succeed("ann@example.test");
    for (let i = 0; i < 4; i++) g.fail("ann@example.test", "203.0.113.1");
    expect(g.check("ann@example.test", "203.0.113.1").blocked).toBe(false);
  });
});
