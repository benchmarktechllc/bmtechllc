import { describe, expect, it } from "vitest";
import { crockford, fnv1a32 } from "../../src/core/hash";
import { referenceCode } from "../../src/core/scheduler";

describe("fnv1a32", () => {
  it("matches published FNV-1a 32-bit vectors", () => {
    expect(fnv1a32("")).toBe(0x811c9dc5);
    expect(fnv1a32("a")).toBe(0xe40c292c);
    expect(fnv1a32("foobar")).toBe(0xbf9cf968);
  });
  it("returns an unsigned 32-bit integer and handles non-ASCII", () => {
    for (const s of ["é", "日本語", "x".repeat(500)]) {
      const h = fnv1a32(s);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0xffffffff);
    }
  });
});

describe("crockford", () => {
  it("defaults to 6 chars from the Crockford alphabet", () => {
    expect(crockford(fnv1a32("abc"))).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/);
  });
  it("honours len and is zero-padded", () => {
    expect(crockford(0, 6)).toBe("000000");
    expect(crockford(31, 2)).toBe("0Z");
    expect(crockford(fnv1a32("abc"), 4)).toHaveLength(4);
  });
});

describe("referenceCode is unchanged by the hash extraction", () => {
  // Fixtures computed from the pre-refactor implementation.
  it.each([
    ["2026-12-07T10:00", undefined, "SIM-7F9QZ4"],
    ["", undefined, "SIM-0HS7E5"],
    ["a", undefined, "SIM-J0RA9C"],
    ["é", undefined, "SIM-F9VT61"],
  ])("referenceCode(%j)", (id, salt, expected) => {
    expect(referenceCode(id, salt)).toBe(expected);
  });
  it("agrees with crockford(fnv1a32(id + salt))", () => {
    expect(referenceCode("slot-1", "s")).toBe(`SIM-${crockford(fnv1a32("slot-1s"))}`);
  });
});
