import { describe, expect, it } from "vitest";
import { addDays, officeHoursOn, spokenSlot, zonedTimeToUtc } from "../src/clock";
import { slotsFor } from "../src/db/booking";
import { firm } from "../src/firm.config";

// Slot generation from config, in the firm's timezone. No database needed.
const config = {
  ...firm,
  timezone: "America/New_York",
  officeHours: {
    1: { open: "09:00", close: "17:00" },
    2: { open: "09:00", close: "17:00" },
    3: { open: "09:00", close: "17:00" },
    4: { open: "09:00", close: "17:00" },
    5: { open: "09:00", close: "17:00" },
  },
  closedDates: ["2027-03-16"],
  slotMinutes: 30,
  consultingAttorneys: 2,
  slotDaysAhead: 14,
};

const iso = (d: Date) => d.toISOString();

describe("local time to UTC", () => {
  it("uses EST before and EDT after the March 2027 change", () => {
    // US DST starts Sunday 2027-03-14.
    expect(iso(zonedTimeToUtc("2027-03-12", 9 * 60, "America/New_York"))).toBe(
      "2027-03-12T14:00:00.000Z",
    );
    expect(iso(zonedTimeToUtc("2027-03-15", 9 * 60, "America/New_York"))).toBe(
      "2027-03-15T13:00:00.000Z",
    );
  });

  it("uses EDT before and EST after the November 2026 change", () => {
    // US DST ends Sunday 2026-11-01.
    expect(iso(zonedTimeToUtc("2026-10-30", 16 * 60 + 30, "America/New_York"))).toBe(
      "2026-10-30T20:30:00.000Z",
    );
    expect(iso(zonedTimeToUtc("2026-11-02", 16 * 60 + 30, "America/New_York"))).toBe(
      "2026-11-02T21:30:00.000Z",
    );
  });

  it("adds calendar days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });
});

describe("slotsFor", () => {
  // Thursday 2027-03-11, 10:00 EST.
  const now = new Date("2027-03-11T15:00:00Z");
  const rows = slotsFor(now, config);
  const startsOn = (date: string) =>
    rows.filter((r) => spokenDate(r.startsAt) === date).map((r) => r.startsAt);
  const spokenDate = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(d);

  it("covers office hours on open days only, one row per attorney per time", () => {
    // Weekdays from Thu 3/11 to Wed 3/24 (14 days), less the closed 3/16: 9 days.
    const days = new Set(rows.map((r) => spokenDate(r.startsAt)));
    expect([...days].sort()).toEqual([
      "2027-03-11",
      "2027-03-12",
      "2027-03-15",
      "2027-03-17",
      "2027-03-18",
      "2027-03-19",
      "2027-03-22",
      "2027-03-23",
      "2027-03-24",
    ]);
    // 09:00 to 16:30 every 30 minutes = 16 times, x 2 attorneys.
    expect(startsOn("2027-03-12")).toHaveLength(32);
    expect(rows).toHaveLength(9 * 32);
    for (const r of rows) {
      expect(r.endsAt.getTime() - r.startsAt.getTime()).toBe(30 * 60_000);
      expect([1, 2]).toContain(r.attorney);
    }
  });

  it("produces no slots on a closed date or a weekend", () => {
    expect(startsOn("2027-03-16")).toEqual([]);
    expect(startsOn("2027-03-13")).toEqual([]);
    expect(startsOn("2027-03-14")).toEqual([]);
    expect(officeHoursOn("2027-03-16", config)).toBeNull();
    expect(officeHoursOn("2027-03-13", config)).toBeNull();
  });

  it("keeps 9:00 to 16:30 local on both sides of the DST change", () => {
    const fri = startsOn("2027-03-12");
    const mon = startsOn("2027-03-15");
    expect(iso(fri[0]!)).toBe("2027-03-12T14:00:00.000Z");
    expect(iso(fri.at(-1)!)).toBe("2027-03-12T21:30:00.000Z");
    expect(iso(mon[0]!)).toBe("2027-03-15T13:00:00.000Z");
    expect(iso(mon.at(-1)!)).toBe("2027-03-15T20:30:00.000Z");
    expect(spokenSlot(fri[0]!, config)).toBe("Friday, March 12 at 9:00 AM");
    expect(spokenSlot(mon[0]!, config)).toBe("Monday, March 15 at 9:00 AM");
  });

  it("starts from the firm's local date, not the UTC date", () => {
    // 2027-03-12 02:00 UTC is still Thursday 3/11 evening in New York.
    const late = slotsFor(new Date("2027-03-12T02:00:00Z"), config);
    expect(spokenDate(late[0]!.startsAt)).toBe("2027-03-11");
  });

  it("is the same list every time (the generator relies on that for idempotency)", () => {
    expect(slotsFor(now, config)).toEqual(rows);
  });
});
