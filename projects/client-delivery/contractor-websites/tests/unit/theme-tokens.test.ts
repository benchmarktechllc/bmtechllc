import { describe, expect, it } from "vitest";
import {
  COLOR_TOKENS,
  SITE_IDS,
  TOKEN_NAMES,
  luminance,
  readRootTokens,
  readTokensFromCss,
  readText,
  readThemeTokens,
} from "./helpers/css";

const RADIUS: Record<string, string> = {
  vance: "0",
  halvorsen: "0",
  marrow: "0",
  brightframe: "16px",
  cinderwell: "4px",
};

const GENERIC = /(serif|sans-serif|monospace|system-ui|cursive)\s*$/;

describe("theme tokens", () => {
  for (const site of SITE_IDS) {
    describe(site, () => {
      const css = () => readText(`src/styles/themes/${site}.css`);

      it('is scoped to [data-theme="<site>"]', () => {
        expect(css()).toContain(`[data-theme="${site}"]`);
      });

      it("defines exactly the 14 tokens", () => {
        const tokens = readThemeTokens(site);
        expect(Object.keys(tokens).sort()).toEqual([...TOKEN_NAMES].sort());
        for (const name of TOKEN_NAMES) expect(tokens[name], name).toBeTruthy();
      });

      it("uses 6-digit hex for the 9 color tokens", () => {
        const tokens = readThemeTokens(site);
        for (const name of COLOR_TOKENS) {
          expect(tokens[name], name).toMatch(/^#[0-9a-fA-F]{6}$/);
        }
      });

      it("has the specified radius", () => {
        expect(readThemeTokens(site)["--radius"]).toMatch(
          new RegExp(`^${RADIUS[site]}$`),
        );
      });

      it("references its own next/font variables with a generic fallback", () => {
        const tokens = readThemeTokens(site);
        expect(tokens["--font-display"]).toMatch(
          new RegExp(`^var\\(--font-${site}-display\\),\\s*`),
        );
        expect(tokens["--font-body"]).toMatch(
          new RegExp(`^var\\(--font-${site}-body\\),\\s*`),
        );
        expect(tokens["--font-display"]).toMatch(GENERIC);
        expect(tokens["--font-body"]).toMatch(GENERIC);
      });

      it("has a motion duration in ms", () => {
        expect(readThemeTokens(site)["--motion-ms"]).toMatch(/^\d+ms$/);
      });
    });
  }

  it("halvorsen declares color-scheme: light so native controls match its ivory surfaces", () => {
    const css = readText("src/styles/themes/halvorsen.css").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const block = /\[data-theme="halvorsen"\]\s*\{([^}]*)\}/.exec(css);
    expect(block, "halvorsen theme block").not.toBeNull();
    expect(block![1]).toMatch(/color-scheme:\s*light\s*;/);
  });

  it("marrow declares color-scheme: light so native controls match its white surfaces", () => {
    const css = readText("src/styles/themes/marrow.css").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const block = /\[data-theme="marrow"\]\s*\{([^}]*)\}/.exec(css);
    expect(block, "marrow theme block").not.toBeNull();
    expect(block![1]).toMatch(/color-scheme:\s*light\s*;/);
  });

  it("vance declares color-scheme: dark so native controls match its dark surfaces", () => {
    const css = readText("src/styles/themes/vance.css").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const block = /\[data-theme="vance"\]\s*\{([^}]*)\}/.exec(css);
    expect(block, "vance theme block").not.toBeNull();
    expect(block![1]).toMatch(/color-scheme:\s*dark\s*;/);
  });

  it("vance print override is light", () => {
    const t = readTokensFromCss(
      readText("src/styles/themes/vance.css"),
      'html [data-theme="vance"]',
    );
    for (const name of ["--bg", "--fg", "--muted", "--surface", "--border"]) {
      expect(t[name], name).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
    // Light ground: background and surface are both light.
    expect(luminance(t["--bg"])).toBeGreaterThan(0.8);
    expect(luminance(t["--surface"])).toBeGreaterThan(0.8);
  });

  it("themes.css imports all five theme files", () => {
    const css = readText("src/styles/themes.css");
    for (const site of SITE_IDS) {
      expect(css).toMatch(new RegExp(`@import\\s+"\\./themes/${site}\\.css"`));
    }
  });

  it("themes.css has neutral :root defaults for all 14 tokens", () => {
    const tokens = readRootTokens();
    expect(Object.keys(tokens).sort()).toEqual([...TOKEN_NAMES].sort());
    for (const name of COLOR_TOKENS) {
      expect(tokens[name], name).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("accents are pairwise distinct", () => {
    const accents = SITE_IDS.map((s) =>
      readThemeTokens(s)["--accent"].toLowerCase(),
    );
    expect(new Set(accents).size).toBe(SITE_IDS.length);
  });

  it("display font variables are pairwise distinct", () => {
    const fonts = SITE_IDS.map((s) => readThemeTokens(s)["--font-display"]);
    expect(new Set(fonts).size).toBe(SITE_IDS.length);
  });
});
