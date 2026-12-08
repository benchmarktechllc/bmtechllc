import { describe, expect, it } from "vitest";
import { localDateKey, msUntilNextLocalMidnight } from "../../src/core/scheduler";

describe("localDateKey", () => {
  it("formats the local calendar date as YYYY-MM-DD with padding", () => {
    expect(localDateKey(new Date(2026, 0, 5, 9, 30))).toBe("2026-01-05");
    expect(localDateKey(new Date(2026, 11, 31, 23, 59, 59, 999))).toBe("2026-12-31");
  });
  it("uses local getters, not UTC", () => {
    expect(localDateKey(new Date(2026, 5, 15, 0, 0, 1))).toBe("2026-06-15");
  });
});

describe("msUntilNextLocalMidnight", () => {
  it("returns the ms to the next local 00:00", () => {
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 8, 23, 59, 50))).toBe(10_000);
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 8, 12, 0, 0))).toBe(12 * 3_600_000);
  });
  it("is a full day at exactly local midnight and 1 ms just before", () => {
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 8, 0, 0, 0, 0))).toBe(86_400_000);
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 8, 23, 59, 59, 999))).toBe(1);
  });
  it("crosses month and year boundaries", () => {
    expect(msUntilNextLocalMidnight(new Date(2026, 11, 31, 23, 0, 0))).toBe(3_600_000);
  });
});
