import { describe, expect, it } from "vitest";
import { AuthSignInLimiter, withSignInRateLimit } from "../lib/auth-rate-limit";

const URL_ = "https://example-tunnel.trycloudflare.com/api/auth/sign-in/email";

/** A fake Better Auth handler: the dummy password is always wrong. */
const failing = async () => new Response(JSON.stringify({ message: "Invalid" }), { status: 401 });

function post(opts: { ip?: string; email?: string; url?: string; method?: string }) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.ip) headers["cf-connecting-ip"] = opts.ip;
  return new Request(opts.url ?? URL_, {
    method: opts.method ?? "POST",
    headers,
    body:
      opts.method === "GET"
        ? undefined
        : JSON.stringify({ email: opts.email ?? "nobody@example.test", password: "x" }),
  });
}

async function attempt(
  limiter: AuthSignInLimiter,
  opts: Parameters<typeof post>[0],
  handler = failing,
) {
  return (await withSignInRateLimit(post(opts), handler, limiter)).status;
}

describe("POST /api/auth/sign-in/email rate limit", () => {
  it("returns 429 after 5 failed attempts for one email from one cf-connecting-ip", async () => {
    const l = new AuthSignInLimiter();
    const codes: number[] = [];
    for (let i = 0; i < 15; i++) codes.push(await attempt(l, { ip: "203.0.113.5" }));
    expect(codes.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(codes.slice(5).every((c) => c === 429)).toBe(true);
  });

  it("returns 429 after 20 failed attempts from one address across different emails", async () => {
    const l = new AuthSignInLimiter();
    const codes: number[] = [];
    for (let i = 0; i < 25; i++)
      codes.push(await attempt(l, { ip: "203.0.113.5", email: `u${i}@example.test` }));
    expect(codes.slice(0, 20).every((c) => c === 401)).toBe(true);
    expect(codes.slice(20).every((c) => c === 429)).toBe(true);
  });

  it("does not affect a different address", async () => {
    const l = new AuthSignInLimiter();
    for (let i = 0; i < 10; i++) await attempt(l, { ip: "203.0.113.5" });
    expect(await attempt(l, { ip: "203.0.113.6", email: "someone@example.test" })).toBe(401);
  });

  it("leaves requests without cf-connecting-ip (localhost) unlimited", async () => {
    const l = new AuthSignInLimiter();
    for (let i = 0; i < 40; i++) expect(await attempt(l, {})).toBe(401);
  });

  it("a good sign-in clears that email's failures", async () => {
    const l = new AuthSignInLimiter();
    for (let i = 0; i < 4; i++) await attempt(l, { ip: "203.0.113.5" });
    const ok = async () => new Response("{}", { status: 200 });
    expect(await attempt(l, { ip: "203.0.113.5" }, ok)).toBe(200);
    for (let i = 0; i < 5; i++) expect(await attempt(l, { ip: "203.0.113.5" })).toBe(401);
  });

  it("does not limit other auth endpoints or GET", async () => {
    const l = new AuthSignInLimiter();
    const other = "https://example-tunnel.trycloudflare.com/api/auth/get-session";
    for (let i = 0; i < 30; i++) {
      expect(await attempt(l, { ip: "203.0.113.5", url: other })).toBe(401);
      expect(await attempt(l, { ip: "203.0.113.5", url: other, method: "GET" })).toBe(401);
    }
  });

  it("sends Retry-After on 429", async () => {
    const l = new AuthSignInLimiter();
    for (let i = 0; i < 5; i++) await attempt(l, { ip: "203.0.113.5" });
    const res = await withSignInRateLimit(post({ ip: "203.0.113.5" }), failing, l);
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
