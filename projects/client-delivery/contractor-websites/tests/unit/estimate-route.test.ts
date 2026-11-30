import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

// The route is imported lazily so a missing module fails only its own tests.
const loadRoute = () => import("@/app/api/sim/estimate/route");

const post = async (body: string | undefined) => {
  const { POST } = await loadRoute();
  return POST(
    new NextRequest("http://x/api/sim/estimate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    }),
  );
};
const postJson = (value: unknown) => post(JSON.stringify(value));

const VALID = {
  roomType: "primary-bath",
  sqft: 120,
  tier: "premium",
  options: ["heated-floors"],
};

describe("POST /api/sim/estimate", () => {
  it("returns 200 with simulated, input, line items, subtotal, range and currency", async () => {
    const res = await postJson(VALID);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.simulated).toBe(true);
    expect(body.input).toEqual(VALID);
    expect(body.subtotal).toBe(92300);
    expect(body.low).toBe(81200);
    expect(body.high).toBe(103400);
    expect(body.currency).toBe("USD");
    expect(body.lineItems).toHaveLength(2);
    expect(body.lineItems[0]).toEqual(
      expect.objectContaining({
        id: "base",
        label: "Primary bath, 120 sq ft, Premium finish",
        amount: 89100,
      }),
    );
    expect(body.lineItems[1]).toEqual(
      expect.objectContaining({ label: "Heated floors", amount: 3200 }),
    );
  });

  it("prices the default input (kitchen, 180 sq ft, essential)", async () => {
    const body = await (
      await postJson({
        roomType: "kitchen",
        sqft: 180,
        tier: "essential",
        options: [],
      })
    ).json();
    expect(body.low).toBe(71300);
    expect(body.high).toBe(90700);
  });

  const bad: [string, () => Promise<Response>][] = [
    ["invalid JSON", () => post("{not json")],
    ["an empty body", () => post(undefined)],
    ["an unknown room", () => postJson({ ...VALID, roomType: "garage" })],
    ["an unknown tier", () => postJson({ ...VALID, tier: "gold" })],
    ["an unknown option", () => postJson({ ...VALID, options: ["sauna"] })],
    [
      "an option that does not apply to the room",
      () =>
        postJson({ ...VALID, roomType: "kitchen", options: ["steam-shower"] }),
    ],
    ["sqft below the range", () => postJson({ ...VALID, sqft: 29 })],
    ["sqft above the range", () => postJson({ ...VALID, sqft: 1501 })],
    ["a fractional sqft", () => postJson({ ...VALID, sqft: 120.5 })],
    ["a string sqft", () => postJson({ ...VALID, sqft: "120" })],
  ];
  for (const [name, call] of bad) {
    it(`returns 400 with simulated:true and a string error for ${name}`, async () => {
      const res = await call();
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.simulated).toBe(true);
      expect(typeof body.error).toBe("string");
      expect(body.error.trim()).not.toBe("");
    });
  }

  it("sets Cache-Control: no-store on success and on errors", async () => {
    expect((await postJson(VALID)).headers.get("cache-control")).toBe(
      "no-store",
    );
    expect(
      (await postJson({ ...VALID, sqft: 1 })).headers.get("cache-control"),
    ).toBe("no-store");
    expect((await post("{nope")).headers.get("cache-control")).toBe("no-store");
  });

  it("returns identical JSON for identical requests", async () => {
    const a = await (await postJson(VALID)).text();
    const b = await (await postJson(VALID)).text();
    expect(b).toBe(a);
  });

  it("exports POST only (no GET, so the endpoint is not cacheable or linkable)", async () => {
    const mod = (await loadRoute()) as Record<string, unknown>;
    expect(typeof mod.POST).toBe("function");
    expect(mod.GET).toBeUndefined();
    expect("GET" in mod).toBe(false);
  });
});
