import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, SITE_IDS, readText } from "./helpers/css";

const FONT_DIR = "src/styles/fonts";

/** Families imported from next/font/google, e.g. { Cormorant_Garamond, Jost }. */
function families(site: string): string[] {
  const src = readText(`${FONT_DIR}/${site}.ts`).replace(
    /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
    "",
  );
  const m = /import\s*\{([^}]*)\}\s*from\s*["']next\/font\/google["']/.exec(
    src,
  );
  if (!m) throw new Error(`${site}.ts has no next/font/google import`);
  return m[1]
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const EXPECTED: Record<string, string[]> = {
  vance: ["Oswald", "Public_Sans"],
  halvorsen: ["Playfair_Display", "Hanken_Grotesk"],
  marrow: ["Poppins", "Open_Sans"],
  brightframe: ["Space_Grotesk", "Inter"],
  cinderwell: ["Barlow_Condensed", "Barlow"],
};

describe("site fonts", () => {
  it("has a fonts file for each site", () => {
    const files = readdirSync(path.join(ROOT, FONT_DIR)).filter((f) =>
      SITE_IDS.some((s) => f === `${s}.ts`),
    );
    expect(files.sort()).toEqual(SITE_IDS.map((s) => `${s}.ts`).sort());
  });

  for (const site of SITE_IDS) {
    it(`${site} imports exactly two font families`, () => {
      expect(families(site)).toHaveLength(2);
    });
  }

  it("no family is used by two sites", () => {
    const all = SITE_IDS.flatMap((s) => families(s));
    expect(all.filter((f, i) => all.indexOf(f) !== i)).toEqual([]);
  });

  it("marrow uses Poppins for display and Open Sans for body", () => {
    expect([...families("marrow")].sort()).toEqual(["Open_Sans", "Poppins"]);
    const src = readText(`${FONT_DIR}/marrow.ts`);
    expect(src).toMatch(/Poppins\(/);
    expect(src).toMatch(/Open_Sans\(/);
    expect(src).toContain("--font-marrow-display");
    expect(src).toContain("--font-marrow-body");
    expect(src).toMatch(/export const marrowFonts\b/);
  });

  it("marrow loads Poppins at weights 400, 600 and 700", () => {
    const src = readText(`${FONT_DIR}/marrow.ts`);
    expect(src).toMatch(/weight:\s*\[\s*"400"\s*,\s*"600"\s*,\s*"700"\s*\]/);
  });

  it("every other site keeps its font pair", () => {
    for (const site of SITE_IDS) {
      if (site === "marrow") continue;
      // Import order within the braces does not matter, only the pair.
      expect([...families(site)].sort(), site).toEqual(
        [...EXPECTED[site]].sort(),
      );
    }
  });

  it("Cormorant_Garamond and Jost are gone from the fonts folder", () => {
    for (const f of readdirSync(path.join(ROOT, FONT_DIR))) {
      if (!f.endsWith(".ts")) continue;
      const src = readText(`${FONT_DIR}/${f}`);
      expect(src, f).not.toMatch(/Cormorant_Garamond/);
      expect(src, f).not.toMatch(/\bJost\b/);
    }
  });
});
