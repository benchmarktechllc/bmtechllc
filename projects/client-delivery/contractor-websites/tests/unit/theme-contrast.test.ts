import { describe, expect, it } from "vitest";
import {
  SITE_IDS,
  contrastRatio,
  readRootTokens,
  readThemeTokens,
} from "./helpers/css";

describe("contrastRatio helper", () => {
  it("black on white is 21:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });
  it("is symmetric and 1:1 for equal colors", () => {
    expect(contrastRatio("#336699", "#336699")).toBeCloseTo(1, 5);
    expect(contrastRatio("#336699", "#ffffff")).toBeCloseTo(
      contrastRatio("#ffffff", "#336699"),
      10,
    );
  });
});

const sets: [string, () => Record<string, string>][] = [
  ...SITE_IDS.map((s): [string, () => Record<string, string>] => [
    s,
    () => readThemeTokens(s),
  ]),
  [":root", readRootTokens],
];

describe("theme contrast (WCAG AA)", () => {
  for (const [name, read] of sets) {
    describe(name, () => {
      const pairs: [string, string, number][] = [
        ["--fg", "--bg", 4.5],
        ["--fg", "--surface", 4.5],
        ["--muted", "--bg", 4.5],
        ["--muted", "--surface", 4.5],
        ["--accent-fg", "--accent", 4.5],
        ["--accent", "--bg", 3],
      ];
      for (const [a, b, min] of pairs) {
        it(`${a} on ${b} >= ${min}`, () => {
          const t = read();
          const ratio = contrastRatio(t[a], t[b]);
          expect(ratio, `${a} ${t[a]} vs ${b} ${t[b]}`).toBeGreaterThanOrEqual(
            min,
          );
        });
      }
    });
  }
});
