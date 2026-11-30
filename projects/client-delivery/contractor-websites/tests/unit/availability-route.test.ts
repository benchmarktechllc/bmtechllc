import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/sim/availability/route";

const call = (query: string) =>
  GET(new NextRequest(`http://x/api/sim/availability?${query}`));

describe("GET /api/sim/availability", () => {
  it("returns 200 with simulated:true and slots", async () => {
    const res = await call("site=vance&from=2026-12-08&days=14");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.simulated).toBe(true);
    expect(body.site).toBe("vance");
    expect(body.timezone).toBe("America/New_York");
    expect(body.slotMinutes).toBe(60);
    expect(body.from).toBe("2026-12-08");
    expect(body.days).toBe(14);
    const ids = body.slots.map((s: { id: string }) => s.id);
    expect(ids).toContain("2026-12-10T10:00");
    expect(body.slots[0]).toEqual(
      expect.objectContaining({
        id: expect.any(String),
        date: expect.any(String),
        start: expect.any(String),
        end: expect.any(String),
      }),
    );
  });

  it("serves marrow: 200, 60-minute slots, Thu 2026-12-10 at 11:00 open, no slots on the 2026-12-17 blackout", async () => {
    const res = await call("site=marrow&from=2026-12-08&days=14");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.simulated).toBe(true);
    expect(body.site).toBe("marrow");
    expect(body.timezone).toBe("America/New_York");
    expect(body.slotMinutes).toBe(60);
    const ids = body.slots.map((s: { id: string }) => s.id);
    expect(ids).toContain("2026-12-10T11:00");
    expect(ids.filter((id: string) => id.startsWith("2026-12-17"))).toEqual([]);
  });

  it("defaults days to 14", async () => {
    const body = await (await call("site=vance&from=2026-12-08")).json();
    expect(body.days).toBe(14);
  });

  const bad = [
    ["missing site", "from=2026-12-08"],
    ["unknown site", "site=acme&from=2026-12-08"],
    ["bad from", "site=vance&from=2026-02-30"],
    ["bad days", "site=vance&from=2026-12-08&days=29"],
  ];
  for (const [name, query] of bad) {
    it(`returns 400 with simulated:true for ${name}`, async () => {
      const res = await call(query);
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.simulated).toBe(true);
      expect(typeof body.error).toBe("string");
    });
  }

  it("returns 404 with simulated:true for a site without a registry entry", async () => {
    const res = await call("site=halvorsen&from=2026-12-08");
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.simulated).toBe(true);
    expect(typeof body.error).toBe("string");
  });

  it("sets Cache-Control: no-store on success and errors", async () => {
    for (const q of [
      "site=vance&from=2026-12-08",
      "site=vance",
      "site=halvorsen&from=2026-12-08",
    ]) {
      const res = await call(q);
      expect(res.headers.get("cache-control"), q).toBe("no-store");
    }
  });

  it("returns identical JSON for identical requests", async () => {
    const a = await (await call("site=vance&from=2026-12-08")).text();
    const b = await (await call("site=vance&from=2026-12-08")).text();
    expect(b).toBe(a);
  });
});
