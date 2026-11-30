import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, SITE_IDS } from "./helpers/css";

// Static scan of component source for convention violations (CLAUDE.md "Conventions", SPEC section 8).

function walk(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith(".tsx")) out.push(full);
  }
  return out;
}

function rel(file: string): string {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

/** Remove block and line comments so prose never trips the scan. */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const files = [
  ...walk(path.join(ROOT, "src/app")),
  ...walk(path.join(ROOT, "src/components")),
].map((f) => ({ file: rel(f), src: stripComments(readFileSync(f, "utf8")) }));

function walkCss(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walkCss(full));
    else if (full.endsWith(".css")) out.push(full);
  }
  return out;
}

const cssFiles = walkCss(path.join(ROOT, "src/app")).map((f) => ({
  file: rel(f),
  src: readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""),
}));

const HEX =
  /(?<![\w&/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/;
const COLOR_FN = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;
const PALETTE =
  /\b(?:bg|text|border|ring|from|to|via|fill|stroke|outline|divide|decoration|accent|caret|shadow|placeholder)-(?:(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}|white|black)\b/;
const FONT = /font-family|fontFamily|\bfont-\[/;

function offenders(re: RegExp, only?: (f: string) => boolean): string[] {
  return files
    .filter((f) => (only ? only(f.file) : true) && re.test(f.src))
    .map((f) => f.file);
}

describe("guardrail scanner self-test", () => {
  it("scans a non-trivial set of files", () => {
    expect(files.length).toBeGreaterThan(0);
  });
  it("regexes catch known-bad samples and ignore known-good ones", () => {
    expect(HEX.test('style={{ color: "#fff" }}')).toBe(true);
    expect(HEX.test("color: #1a2b3c")).toBe(true);
    expect(HEX.test('href="#main"')).toBe(false);
    expect(COLOR_FN.test("rgb(0 0 0)")).toBe(true);
    expect(COLOR_FN.test("oklch(0.5 0.1 200)")).toBe(true);
    expect(PALETTE.test("bg-blue-500 p-4")).toBe(true);
    expect(PALETTE.test("text-white")).toBe(true);
    expect(PALETTE.test("bg-accent text-fg")).toBe(false);
    expect(FONT.test("font-[Arial]")).toBe(true);
    expect(FONT.test("font-display")).toBe(false);
    // color-mix on tokens is allowed in site CSS; literal color functions are not.
    expect(
      COLOR_FN.test("color-mix(in srgb, var(--accent) 60%, var(--fg))"),
    ).toBe(false);
  });
});

describe("site CSS guardrails (src/app .css)", () => {
  it("scans the site CSS files", () => {
    expect(cssFiles.length).toBeGreaterThan(0);
  });
  it("site CSS has no hex or color functions", () => {
    const bad = cssFiles
      .filter((f) => HEX.test(f.src) || COLOR_FN.test(f.src))
      .map((f) => f.file);
    expect(bad).toEqual([]);
  });
});

describe("source guardrails (src/app and src/components .tsx)", () => {
  it("has no hex color literals", () => {
    expect(offenders(HEX)).toEqual([]);
  });
  it("has no rgb/hsl/oklch color functions", () => {
    expect(offenders(COLOR_FN)).toEqual([]);
  });
  it("has no Tailwind palette color classes (use token utilities)", () => {
    expect(offenders(PALETTE)).toEqual([]);
  });
  it("sets no font-family or arbitrary font classes (fonts come from tokens)", () => {
    expect(offenders(FONT)).toEqual([]);
  });

  for (const label of [
    "Fictional company",
    "BMTech demo",
    "Simulated:",
    "Estimate is illustrative",
  ]) {
    it(`"${label}" appears only in src/components/shared/`, () => {
      const bad = files
        .filter((f) => !f.file.startsWith("src/components/shared/"))
        .filter((f) => f.src.includes(label))
        .map((f) => f.file);
      expect(bad).toEqual([]);
    });
  }

  it("no site imports another site's _components", () => {
    const bad: string[] = [];
    for (const f of files) {
      const own = SITE_IDS.find((s) => f.file.startsWith(`src/app/${s}/`));
      for (const m of f.src.matchAll(/from\s+["']([^"']+)["']/g)) {
        const spec = m[1];
        if (!spec.includes("_components")) continue;
        const target = SITE_IDS.find((s) =>
          new RegExp(`(^|/)${s}/_components`).test(spec),
        );
        if (target && target !== own) bad.push(`${f.file} -> ${spec}`);
        // The showcase and shared code must not reach into any site's _components.
        if (!own && target) bad.push(`${f.file} -> ${spec}`);
      }
    }
    expect([...new Set(bad)]).toEqual([]);
  });
});
