import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatSlotLabel,
  generateSlots,
  nextDayISO,
  parseAvailabilityQuery,
} from "@/lib/slots";
import { availability } from "@/data/vance";
import type { Availability } from "@/lib/types";

// 2026-12-10 is a Thursday (day 4).
function av(over: Partial<Availability> = {}): Availability {
  return {
    timezone: "America/New_York",
    weekly: [{ day: 4, start: "09:00", end: "12:00" }],
    slotMinutes: 60,
    blackoutDates: [],
    ...over,
  };
}

afterEach(() => vi.useRealTimers());

describe("generateSlots", () => {
  it("expands weekly hours into slots", () => {
    const slots = generateSlots(av(), "2026-12-10", 1);
    expect(slots.map((s) => s.start)).toEqual(["09:00", "10:00", "11:00"]);
    expect(slots[0]).toEqual({
      id: "2026-12-10T09:00",
      date: "2026-12-10",
      start: "09:00",
      end: "10:00",
    });
  });

  it("only yields configured weekdays", () => {
    const slots = generateSlots(av(), "2026-12-07", 7);
    expect(new Set(slots.map((s) => s.date))).toEqual(new Set(["2026-12-10"]));
  });

  it("supports several ranges on one day", () => {
    const slots = generateSlots(
      av({
        weekly: [
          { day: 4, start: "09:00", end: "10:00" },
          { day: 4, start: "13:00", end: "15:00" },
        ],
      }),
      "2026-12-10",
      1,
    );
    expect(slots.map((s) => s.start)).toEqual(["09:00", "13:00", "14:00"]);
  });

  it("drops a partial tail slot", () => {
    const slots = generateSlots(
      av({ weekly: [{ day: 4, start: "09:00", end: "11:30" }] }),
      "2026-12-10",
      1,
    );
    expect(slots.map((s) => s.start)).toEqual(["09:00", "10:00"]);
  });

  it("removes a blackout date entirely", () => {
    const slots = generateSlots(
      av({ blackoutDates: ["2026-12-10"] }),
      "2026-12-10",
      1,
    );
    expect(slots).toEqual([]);
  });

  it("covers the window [from, from + days)", () => {
    // Thursdays: Dec 10 and Dec 17. days 7 from Dec 10 excludes Dec 17.
    const seven = generateSlots(av(), "2026-12-10", 7);
    expect(new Set(seven.map((s) => s.date))).toEqual(new Set(["2026-12-10"]));
    const eight = generateSlots(av(), "2026-12-11", 7);
    expect(new Set(eight.map((s) => s.date))).toEqual(new Set(["2026-12-17"]));
  });

  it("is deterministic regardless of the system clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2020-01-01T00:00:00Z"));
    const a = generateSlots(av(), "2026-12-07", 14);
    vi.setSystemTime(new Date("2031-06-30T23:59:59Z"));
    const b = generateSlots(av(), "2026-12-07", 14);
    expect(b).toEqual(a);
    expect(a.length).toBeGreaterThan(0);
  });

  it("applies the vance seed: Dec 10 at 10:00 is open, Dec 17 is blacked out", () => {
    const slots = generateSlots(availability, "2026-12-08", 14);
    const ids = slots.map((s) => s.id);
    expect(ids).toContain("2026-12-10T10:00");
    expect(ids.filter((id) => id.startsWith("2026-12-17"))).toEqual([]);
    for (const s of slots) {
      const day = new Date(`${s.date}T00:00:00Z`).getUTCDay();
      expect([2, 4, 6]).toContain(day);
    }
  });
});

describe("formatSlotLabel", () => {
  it("formats weekday, month, day and start time", () => {
    expect(formatSlotLabel({ date: "2026-12-10", start: "10:00" })).toBe(
      "Thu, Dec 10 at 10:00",
    );
  });
});

describe("nextDayISO", () => {
  it("uses local date components, one day ahead", () => {
    expect(nextDayISO(new Date(2026, 11, 7, 23, 59))).toBe("2026-12-08");
  });

  it("rolls over a month end", () => {
    expect(nextDayISO(new Date(2026, 11, 31, 8, 0))).toBe("2027-01-01");
  });
});

describe("parseAvailabilityQuery", () => {
  const q = (s: string) => parseAvailabilityQuery(new URLSearchParams(s));

  it("accepts a valid query and defaults days to 14", () => {
    expect(q("site=vance&from=2026-12-10")).toEqual({
      ok: true,
      site: "vance",
      from: "2026-12-10",
      days: 14,
    });
  });

  it("accepts an explicit days value", () => {
    expect(q("site=vance&from=2026-12-10&days=28")).toMatchObject({
      ok: true,
      days: 28,
    });
  });

  const bad = [
    ["missing site", "from=2026-12-10"],
    ["unknown site", "site=acme&from=2026-12-10"],
    ["missing from", "site=vance"],
    ["impossible date", "site=vance&from=2026-02-30"],
    ["wrong date format", "site=vance&from=12/10/2026"],
    ["days 0", "site=vance&from=2026-12-10&days=0"],
    ["days 29", "site=vance&from=2026-12-10&days=29"],
    ["days not a number", "site=vance&from=2026-12-10&days=abc"],
  ];
  for (const [name, query] of bad) {
    it(`rejects ${name} with 400`, () => {
      const r = q(query);
      expect(r.ok).toBe(false);
      if (!r.ok) {
        expect(r.status).toBe(400);
        expect(r.error.trim()).not.toBe("");
      }
    });
  }
});
