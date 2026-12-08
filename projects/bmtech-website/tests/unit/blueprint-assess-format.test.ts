import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatHours,
  formatMonths,
  formatPercent,
  formatSlotDate,
} from "../../src/concepts/blueprint/assess/format";

/*
 * Contract for src/concepts/blueprint/assess/format.ts (named exports, all pure):
 *   formatCurrency(n: number): string        "$28,080"; negatives "-$1,200" (ASCII hyphen); rounded to whole dollars
 *   formatHours(n: number): string           "1,248" (whole number, thousands separators, no unit)
 *   formatMonths(n: number | null): string   "7.4" (1 decimal); null -> "No payback"
 *   formatPercent(n: number): string         "63%" (rounded to whole percent)
 *   formatSlotDate(date: string): string     from YYYY-MM-DD, UTC: "Thursday, March 4, 2027"
 * Every output is Latin-1 only (no U+2212 minus, no narrow no-break space, no en dash).
 */
const latin1 = (s: string) => [...s].every((c) => c.codePointAt(0)! <= 0xff);

describe("formatCurrency", () => {
  it("uses $ and thousands separators", () => {
    expect(formatCurrency(28080)).toBe("$28,080");
    expect(formatCurrency(3600)).toBe("$3,600");
    expect(formatCurrency(0)).toBe("$0");
    expect(formatCurrency(10000000)).toBe("$10,000,000");
  });
  it("rounds to whole dollars", () => {
    expect(formatCurrency(28080.4)).toBe("$28,080");
    expect(formatCurrency(28080.6)).toBe("$28,081");
  });
  it("uses an ASCII hyphen for negatives", () => {
    expect(formatCurrency(-1200)).toBe("-$1,200");
    expect(latin1(formatCurrency(-1200))).toBe(true);
  });
});

describe("formatHours", () => {
  it("formats whole hours with separators", () => {
    expect(formatHours(624)).toBe("624");
    expect(formatHours(1248)).toBe("1,248");
    expect(formatHours(1248.4)).toBe("1,248");
  });
});

describe("formatMonths", () => {
  it("shows one decimal", () => {
    expect(formatMonths(7.3529)).toBe("7.4");
    expect(formatMonths(0)).toBe("0.0");
    expect(formatMonths(12)).toBe("12.0");
  });
  it("says no payback for null", () => {
    expect(formatMonths(null)).toBe("No payback");
  });
});

describe("formatPercent", () => {
  it("rounds to a whole percent", () => {
    expect(formatPercent(63.2)).toBe("63%");
    expect(formatPercent(63.5)).toBe("64%");
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(100)).toBe("100%");
  });
  it("uses an ASCII hyphen for negatives", () => {
    expect(formatPercent(-12.4)).toBe("-12%");
  });
});

describe("formatSlotDate", () => {
  it("formats YYYY-MM-DD in UTC with the weekday", () => {
    expect(formatSlotDate("2027-03-04")).toBe("Thursday, March 4, 2027");
    expect(formatSlotDate("2027-12-31")).toBe("Friday, December 31, 2027");
    expect(formatSlotDate("2028-02-29")).toBe("Tuesday, February 29, 2028");
  });
  it("does not shift across the date line (UTC, not local)", () => {
    expect(formatSlotDate("2027-01-01")).toBe("Friday, January 1, 2027");
  });
});

describe("Latin-1 output", () => {
  it("every formatter returns Latin-1 only", () => {
    const outs = [
      formatCurrency(1234567.89),
      formatCurrency(-5),
      formatHours(1e6),
      formatMonths(7.35),
      formatMonths(null),
      formatPercent(-3.3),
      formatPercent(1234),
      formatSlotDate("2027-03-04"),
    ];
    for (const o of outs) expect(latin1(o), o).toBe(true);
  });
});
