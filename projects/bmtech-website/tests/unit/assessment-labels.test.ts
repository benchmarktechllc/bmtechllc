import { describe, expect, it } from "vitest";
import * as content from "../../src/content";
import { DIMENSIONS } from "../../src/core/assessment";

// dimensionLabels is a new content export (Slice 10 part 2). Read through a cast so this file
// compiles before the export exists; the test fails until it does.
const labels = (content as unknown as { dimensionLabels?: Record<string, string> }).dimensionLabels;

describe("dimensionLabels", () => {
  it("is exported from src/content", () => {
    expect(labels).toBeDefined();
  });

  it("has a distinct human label for each of the 5 dimensions, and nothing else", () => {
    expect(Object.keys(labels ?? {}).sort()).toEqual([...DIMENSIONS].sort());
    const values = Object.values(labels ?? {});
    expect(new Set(values).size).toBe(5);
    for (const d of DIMENSIONS) {
      const l = labels?.[d] ?? "";
      expect(l.length).toBeGreaterThan(3);
      expect(l).not.toBe(d);
      expect(l[0]).toBe(l[0]?.toUpperCase());
    }
  });
});
