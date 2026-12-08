import { describe, expect, it } from "vitest";
import { generateSlots, referenceCode, selectSlot } from "../../src/core/scheduler";

const clockAt = (y: number, m: number, d: number) => () => new Date(y, m, d, 9);

const TIMES = ["10:00", "13:00", "15:30"];
const dates = (slots: { date: string }[]) => [...new Set(slots.map((s) => s.date))];

const WEEK1 = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];
const WEEK2 = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];

describe("generateSlots with a bad clock", () => {
  it("throws on an invalid Date instead of returning NaN slots", () => {
    expect(() => generateSlots(() => new Date(NaN))).toThrow(RangeError);
  });
});

describe("generateSlots", () => {
  const slots = generateSlots(clockAt(2026, 11, 3)); // Thursday

  it("makes 30 slots over 10 weekdays, 3 times per day", () => {
    expect(slots).toHaveLength(30);
    expect(dates(slots)).toHaveLength(10);
    slots.forEach((s, i) => {
      expect(s.index).toBe(i);
      expect(s.time).toBe(TIMES[i % 3]);
      expect(s.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
  it("has unique ids and is sorted by date then time", () => {
    expect(new Set(slots.map((s) => s.id)).size).toBe(30);
    const keys = slots.map((s) => `${s.date} ${s.time}`);
    expect(keys).toEqual([...keys].sort());
  });
  it("marks every 4th slot unavailable (indexes 3,7,...,27)", () => {
    const off = slots.filter((s) => !s.available).map((s) => s.index);
    expect(off).toEqual([3, 7, 11, 15, 19, 23, 27]);
  });
  it("on Thursday starts Friday and skips the weekend", () => {
    expect(dates(slots)).toEqual([
      "2026-12-04",
      ...WEEK1,
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-17",
    ]);
  });
  it.each([
    ["Friday", 4],
    ["Saturday", 5],
    ["Sunday", 6],
  ])("on %s starts the following Monday", (_n, day) => {
    expect(dates(generateSlots(clockAt(2026, 11, day)))).toEqual([...WEEK1, ...WEEK2]);
  });
  it("never includes today", () => {
    expect(dates(generateSlots(clockAt(2026, 11, 7)))[0]).toBe("2026-12-08"); // Monday -> Tuesday
  });
  it("crosses the year boundary from 2026-12-31", () => {
    expect(dates(generateSlots(clockAt(2026, 11, 31)))).toEqual([
      "2027-01-01",
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-07",
      "2027-01-08",
      "2027-01-11",
      "2027-01-12",
      "2027-01-13",
      "2027-01-14",
    ]);
  });
  it("is deterministic for the same clock", () => {
    expect(generateSlots(clockAt(2026, 11, 3))).toEqual(slots);
  });
});

describe("referenceCode", () => {
  it("has the SIM- format with a Crockford base32 body", () => {
    expect(referenceCode("any-slot")).toMatch(/^SIM-[0-9A-HJKMNP-TV-Z]{6}$/);
  });
  it("is deterministic", () => {
    expect(referenceCode("a")).toBe(referenceCode("a"));
    expect(referenceCode("a", "s")).toBe(referenceCode("a", "s"));
  });
  it("differs across slots", () => {
    const slots = generateSlots(clockAt(2026, 11, 3));
    const codes = new Set(slots.map((s) => referenceCode(s.id)));
    expect(codes.size).toBe(slots.length);
  });
  it("matches the format for many inputs", () => {
    for (let i = 0; i < 200; i++)
      expect(referenceCode(`slot-${i}`, `salt${i}`)).toMatch(/^SIM-[0-9A-HJKMNP-TV-Z]{6}$/);
  });
});

describe("selectSlot", () => {
  const slots = generateSlots(clockAt(2026, 11, 3));
  const free = slots.find((s) => s.available)!;
  const taken = slots.find((s) => !s.available)!;

  it("returns the slot and its reference code", () => {
    const r = selectSlot(slots, free.id);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.slot).toEqual(free);
      expect(r.value.referenceCode).toMatch(/^SIM-[0-9A-HJKMNP-TV-Z]{6}$/);
      expect(r.value.referenceCode).toBe(referenceCode(free.id));
    }
  });
  it("rejects unavailable slots", () => {
    expect(selectSlot(slots, taken.id)).toEqual({ ok: false, error: "unavailable" });
  });
  it("rejects unknown ids", () => {
    expect(selectSlot(slots, "nope")).toEqual({ ok: false, error: "unknown" });
    expect(selectSlot([], free.id)).toEqual({ ok: false, error: "unknown" });
  });
});
