import { describe, expect, it } from "vitest";
import {
  SITE_IDS,
  contrastRatio,
  hexToRgb,
  hueDistance,
  luminance,
  mixOver,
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

// Slice 3 (user-approved 2026-11-30, DECISIONS.md section 2): Marrow is a cool white-and-blue site.
// This warm-vs-cool test replaces the Slice 2b gate "halvorsen bg lighter than marrow bg".
describe("marrow architectural-modern palette (Slice 3)", () => {
  const m = () => readThemeTokens("marrow");

  it("marrow tokens match the plan", () => {
    const t = m();
    expect(t["--bg"].toLowerCase()).toBe("#ffffff");
    expect(t["--surface"].toLowerCase()).toBe("#f1f4f9");
    expect(t["--fg"].toLowerCase()).toBe("#141a26");
    expect(t["--muted"].toLowerCase()).toBe("#4f5868");
    expect(t["--border"].toLowerCase()).toBe("#d5dbe5");
    expect(t["--accent"].toLowerCase()).toBe("#22418b");
    expect(t["--accent-fg"].toLowerCase()).toBe("#ffffff");
    expect(t["--danger"].toLowerCase()).toBe("#b42318");
    expect(t["--success"].toLowerCase()).toBe("#1f7a43");
    expect(t["--radius"]).toBe("0");
    expect(t["--shadow"]).toBe("none");
    expect(t["--motion-ms"]).toBe("200ms");
  });

  for (const ground of ["--bg", "--surface"] as const) {
    it(`marrow accent as text on ${ground} >= 4.5`, () => {
      const t = m();
      expect(
        contrastRatio(t["--accent"], t[ground]),
        `accent ${t["--accent"]} vs ${ground} ${t[ground]}`,
      ).toBeGreaterThanOrEqual(4.5);
    });
    for (const token of ["--danger", "--success"] as const) {
      it(`marrow ${token} on ${ground} >= 4.5`, () => {
        const t = m();
        expect(
          contrastRatio(t[token], t[ground]),
          `${token} ${t[token]} vs ${ground} ${t[ground]}`,
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("marrow bg is cool (blue channel at least red) and halvorsen bg is warm (red exceeds blue by 8 or more)", () => {
    const [mr, , mb] = hexToRgb(m()["--bg"]);
    const [hr, , hb] = hexToRgb(readThemeTokens("halvorsen")["--bg"]);
    expect(mb, "marrow bg blue vs red").toBeGreaterThanOrEqual(mr);
    expect(hr - hb, "halvorsen bg red minus blue").toBeGreaterThanOrEqual(8);
  });

  it("marrow accent hue is at least 35 degrees from brightframe's", () => {
    expect(
      hueDistance(m()["--accent"], readThemeTokens("brightframe")["--accent"]),
    ).toBeGreaterThanOrEqual(35);
  });

  it("the hero scrim's top stop keeps accent-fg text at 4.5:1 over a white photo", () => {
    const css = readText("src/app/marrow/_components/marrow.css").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const rule = /\[data-hero-scrim\]\s*\{([^}]*)\}/.exec(css);
    expect(rule, "[data-hero-scrim] rule in marrow.css").not.toBeNull();
    const stop =
      /color-mix\(\s*in srgb\s*,\s*var\(--accent\)\s+(\d+(?:\.\d+)?)%/.exec(
        rule![1],
      );
    expect(stop, "accent color-mix stop in the scrim").not.toBeNull();
    const nn = Number(stop![1]);
    const t = m();
    const ground = mixOver(t["--accent"], nn, "#ffffff");
    expect(
      contrastRatio(t["--accent-fg"], ground),
      `accent-fg ${t["--accent-fg"]} over ${nn}% accent on white = ${ground}`,
    ).toBeGreaterThanOrEqual(4.5);
  });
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
