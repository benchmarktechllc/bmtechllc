import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

export const SITE_IDS = [
  "vance",
  "halvorsen",
  "marrow",
  "brightframe",
  "cinderwell",
] as const;

export const TOKEN_NAMES = [
  "--bg",
  "--surface",
  "--fg",
  "--muted",
  "--border",
  "--accent",
  "--accent-fg",
  "--danger",
  "--success",
  "--font-display",
  "--font-body",
  "--radius",
  "--shadow",
  "--motion-ms",
] as const;

export const COLOR_TOKENS = TOKEN_NAMES.slice(0, 9);

export function readText(rel: string): string {
  return readFileSync(path.join(ROOT, rel), "utf8");
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Returns the declarations of every rule whose selector list contains exactly `selector`.
 * Throws if none is found. Later rules override earlier ones.
 */
export function readTokensFromCss(
  css: string,
  selector: string,
): Record<string, string> {
  const clean = stripComments(css);
  const re = /([^{}]+)\{([^{}]*)\}/g;
  const out: Record<string, string> = {};
  let found = false;
  for (const m of clean.matchAll(re)) {
    // Drop preceding at-statements such as `@import "x";` that the greedy prelude swallowed.
    const prelude = m[1].slice(m[1].lastIndexOf(";") + 1);
    const selectors = prelude.split(",").map((s) => s.trim());
    if (!selectors.includes(selector)) continue;
    found = true;
    for (const decl of m[2].split(";")) {
      const idx = decl.indexOf(":");
      if (idx < 0) continue;
      const name = decl.slice(0, idx).trim();
      const value = decl.slice(idx + 1).trim();
      if (name.startsWith("--")) out[name] = value;
    }
  }
  if (!found) throw new Error(`No rule with selector ${selector}`);
  return out;
}

/** Tokens for one site, read from src/styles/themes/<site>.css under [data-theme="<site>"]. */
export function readThemeTokens(site: string): Record<string, string> {
  const css = readText(`src/styles/themes/${site}.css`);
  return readTokensFromCss(css, `[data-theme="${site}"]`);
}

/** Neutral defaults from `:root` in src/styles/themes.css. */
export function readRootTokens(): Record<string, string> {
  return readTokensFromCss(readText("src/styles/themes.css"), ":root");
}

export function hasSelectorText(css: string, selector: string): boolean {
  return new RegExp(escapeRe(selector)).test(css);
}

/** Parse "#rrggbb" to [r,g,b] (0-255). */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex.trim());
  if (!m) throw new Error(`Not a 6-digit hex color: ${hex}`);
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** HSL hue of a 6-digit hex color in degrees, [0, 360). Greys (no chroma) return 0. */
export function hue(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h: number;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Shortest angular distance between the hues of two colors, [0, 180]. */
export function hueDistance(a: string, b: string): number {
  const d = Math.abs(hue(a) - hue(b)) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Flattens `fg` at `percent`% opacity over `bg` (what `color-mix(in srgb, fg P%, transparent)`
 * paints over an opaque ground) and returns a 6-digit hex.
 */
export function mixOver(fg: string, percent: number, bg: string): string {
  const a = percent / 100;
  const f = hexToRgb(fg);
  const g = hexToRgb(bg);
  const hex = (i: number) =>
    Math.round(f[i] * a + g[i] * (1 - a))
      .toString(16)
      .padStart(2, "0");
  return `#${hex(0)}${hex(1)}${hex(2)}`;
}

/** WCAG 2.x contrast ratio between two 6-digit hex colors. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}
