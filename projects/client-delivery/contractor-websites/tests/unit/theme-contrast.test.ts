import { describe, expect, it } from "vitest";
import {
  SITE_IDS,
  contrastRatio,
  luminance,
  readRootTokens,
  readText,
  readThemeTokens,
  readTokensFromCss,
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

describe("vance accent as text (yellow on dark)", () => {
  it("vance accent as text on bg >= 4.5", () => {
    const t = readThemeTokens("vance");
    expect(contrastRatio(t["--accent"], t["--bg"])).toBeGreaterThanOrEqual(4.5);
  });
  it("vance accent as text on surface >= 4.5", () => {
    const t = readThemeTokens("vance");
    expect(contrastRatio(t["--accent"], t["--surface"])).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe("halvorsen light ivory palette (Slice 2b)", () => {
  const h = () => readThemeTokens("halvorsen");
  it("halvorsen bg luminance > 0.75", () => {
    expect(luminance(h()["--bg"])).toBeGreaterThan(0.75);
  });
  it("halvorsen surface luminance > 0.75", () => {
    expect(luminance(h()["--surface"])).toBeGreaterThan(0.75);
  });
  it("halvorsen bg is lighter than marrow bg by more than 0.08 luminance", () => {
    const diff =
      luminance(h()["--bg"]) - luminance(readThemeTokens("marrow")["--bg"]);
    expect(diff).toBeGreaterThan(0.08);
  });
  for (const token of ["--danger", "--success"] as const) {
    for (const ground of ["--bg", "--surface"] as const) {
      it(`halvorsen ${token} on ${ground} >= 4.5`, () => {
        const t = h();
        expect(
          contrastRatio(t[token], t[ground]),
          `${token} ${t[token]} vs ${ground} ${t[ground]}`,
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("vance print palette (WCAG AA)", () => {
  const print = () =>
    readTokensFromCss(
      readText("src/styles/themes/vance.css"),
      'html [data-theme="vance"]',
    );
  for (const [a, b] of [
    ["--fg", "--bg"],
    ["--muted", "--bg"],
    ["--fg", "--surface"],
  ] as const) {
    it(`vance print palette ${a} on ${b} >= 4.5`, () => {
      const t = print();
      expect(
        contrastRatio(t[a], t[b]),
        `${a} ${t[a]} vs ${b} ${t[b]}`,
      ).toBeGreaterThanOrEqual(4.5);
    });
  }
});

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
