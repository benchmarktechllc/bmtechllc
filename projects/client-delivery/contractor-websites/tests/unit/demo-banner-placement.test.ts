import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, SITE_IDS } from "./helpers/css";

// Static proof that DemoBanner is mounted by layouts, never by page code
// (SPEC section 8: guardrail labels render on every route through the layouts).

const LAYOUTS = [
  "src/app/(showcase)/layout.tsx",
  ...SITE_IDS.map((s) => `src/app/${s}/layout.tsx`),
];

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

/** True when the source renders a <DemoBanner ... /> element. */
function rendersDemoBanner(src: string): boolean {
  return /<DemoBanner[\s/>]/.test(stripComments(src));
}

/** True when the source imports or mentions DemoBanner at all. */
function mentionsDemoBanner(src: string): boolean {
  return /\bDemoBanner\b/.test(stripComments(src));
}

function findPages(dir: string): string[] {
  const out: string[] = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...findPages(full));
    else if (/^page\.(tsx|ts|jsx|js|mdx)$/.test(name)) out.push(full);
  }
  return out;
}

function read(relPath: string): string {
  return readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("DemoBanner placement self-test", () => {
  it("detects a rendered banner and ignores comments", () => {
    expect(rendersDemoBanner('<DemoBanner scope="vance" />')).toBe(true);
    expect(rendersDemoBanner("<DemoBanner\n  scope='all'\n/>")).toBe(true);
    expect(rendersDemoBanner("// <DemoBanner scope='x' />")).toBe(false);
    expect(rendersDemoBanner("/* <DemoBanner /> */ <main />")).toBe(false);
    expect(rendersDemoBanner("<main>{children}</main>")).toBe(false);
  });
  it("flags a page that imports or renders the banner (known-bad sample)", () => {
    const badPage = `import { DemoBanner } from "@/components/shared/DemoBanner";
export default function Page() { return <><DemoBanner scope="vance" /><main /></>; }`;
    expect(mentionsDemoBanner(badPage)).toBe(true);
    expect(rendersDemoBanner(badPage)).toBe(true);
    const goodPage = "export default function Page() { return <main />; }";
    expect(mentionsDemoBanner(goodPage)).toBe(false);
  });
  it("flags a layout that lost its banner (known-bad sample)", () => {
    const badLayout =
      "export default function L({ children }) { return <div>{children}</div>; }";
    expect(rendersDemoBanner(badLayout)).toBe(false);
  });
  it("finds the expected page files", () => {
    expect(findPages(path.join(ROOT, "src/app")).length).toBeGreaterThanOrEqual(
      6,
    );
  });
});

describe("DemoBanner is mounted by layouts, not pages", () => {
  for (const layout of LAYOUTS) {
    it(`${layout} renders <DemoBanner>`, () => {
      expect(existsSync(path.join(ROOT, layout))).toBe(true);
      expect(rendersDemoBanner(read(layout))).toBe(true);
    });
  }

  it("no page.* under src/app imports or renders DemoBanner", () => {
    const bad = findPages(path.join(ROOT, "src/app"))
      .filter((f) => mentionsDemoBanner(readFileSync(f, "utf8")))
      .map((f) => path.relative(ROOT, f).split(path.sep).join("/"));
    expect(bad).toEqual([]);
  });
});
