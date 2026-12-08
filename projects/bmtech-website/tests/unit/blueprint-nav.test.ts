import { describe, expect, it } from "vitest";
import { blueprintNav } from "../../src/concepts/blueprint/nav";

// SPEC §5: /blueprint, /catalog, /method, /work, /insights, /assess, all under /blueprint/.
const expected = [
  "/blueprint",
  "/blueprint/catalog",
  "/blueprint/method",
  "/blueprint/work",
  "/blueprint/insights",
  "/blueprint/assess",
];
const norm = (h: string) => h.replace(/\/+$/, "");

describe("blueprintNav", () => {
  it("lists the 6 SPEC §5 routes in order", () => {
    expect(blueprintNav.map((n) => norm(n.href))).toEqual(expected);
  });
  it("has unique hrefs and non-empty labels and sections", () => {
    expect(new Set(blueprintNav.map((n) => n.href)).size).toBe(6);
    for (const n of blueprintNav) {
      expect(n.label.trim()).not.toBe("");
      expect(n.section.trim()).not.toBe("");
    }
  });
  it("uses root-relative hrefs without a base path", () => {
    for (const n of blueprintNav) expect(n.href.startsWith("/blueprint")).toBe(true);
  });
  it("marks only built pages as available (Slice 10: all six, including Assess)", () => {
    for (const n of blueprintNav) expect(typeof n.available).toBe("boolean");
    expect(blueprintNav.filter((n) => n.available).map((n) => norm(n.href))).toEqual([
      "/blueprint",
      "/blueprint/catalog",
      "/blueprint/method",
      "/blueprint/work",
      "/blueprint/insights",
      "/blueprint/assess",
    ]);
  });
});
