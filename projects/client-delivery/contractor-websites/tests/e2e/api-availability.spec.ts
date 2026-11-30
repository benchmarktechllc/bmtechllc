import { test, expect } from "./fixtures";

const URL = "/api/sim/availability?site=vance&from=2026-12-08&days=14";

test.describe("GET /api/sim/availability (real server)", () => {
  test("returns the contract with simulated:true", async ({ request }) => {
    const res = await request.get(URL);
    expect(res.status()).toBe(200);
    expect(res.headers()["cache-control"]).toBe("no-store");
    const body = await res.json();
    expect(body).toMatchObject({
      simulated: true,
      site: "vance",
      timezone: "America/New_York",
      slotMinutes: 60,
      from: "2026-12-08",
      days: 14,
    });
    expect(body.slots).toContainEqual({
      id: "2026-12-10T10:00",
      date: "2026-12-10",
      start: "10:00",
      end: "11:00",
    });
  });

  test("400 when from is missing", async ({ request }) => {
    const res = await request.get("/api/sim/availability?site=vance");
    expect(res.status()).toBe(400);
    expect((await res.json()).simulated).toBe(true);
  });

  test("returns identical JSON on repeat calls", async ({ request }) => {
    const a = await (await request.get(URL)).text();
    const b = await (await request.get(URL)).text();
    expect(b).toBe(a);
  });
});
