import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/** Static security scan of runtime source: no unsafe HTML, no network APIs, no absolute URLs. */

const REPO = join(__dirname, "..", "..");
const ROOT = join(REPO, "src");
/** Other runtime/build code that must not reach the network either. */
const EXTRA = [
  join(REPO, "scripts"),
  ...readdirSync(REPO)
    .filter((n) => /^next\.config\./.test(n))
    .map((n) => join(REPO, n)),
];

function walk(dir: string): string[] {
  if (!statSync(dir).isDirectory()) return [dir];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return walk(p);
    return /\.(ts|tsx|js|jsx|mjs|css)$/.test(n) && !/\.(test|spec)\./.test(n) ? [p] : [];
  });
}

/** Remove comments so prose in docs does not trip the scan. */
const stripComments = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/**
 * Checked on raw text BEFORE comment stripping, so a quoted "//host" is not mistaken for a comment.
 * Matches a quote/paren/backtick or "=" followed by //host.tld (a real comment is not preceded by these).
 */
const RAW_FORBIDDEN: [string, RegExp][] = [
  ["protocol-relative //host URL", /["'`(=]\s*\/\/[a-z0-9-]+(\.[a-z0-9-]+)+/i],
];

const FORBIDDEN: [string, RegExp][] = [
  ["dangerouslySetInnerHTML", /dangerouslySetInnerHTML/],
  ["innerHTML/outerHTML", /\b(inner|outer)HTML\b/],
  ["insertAdjacentHTML/document.write", /insertAdjacentHTML|document\.write/],
  ["fetch(", /\bfetch\s*\(/],
  ["XMLHttpRequest", /XMLHttpRequest/],
  ["WebSocket", /\bWebSocket\b/],
  ["EventSource", /\bEventSource\b/],
  ["sendBeacon", /sendBeacon/],
  ["eval", /\beval\s*\(|new Function\s*\(/],
  ["absolute http(s) URL", /https?:\/\//],
  ["document.cookie", /document\.cookie/],
  ["<script", /<script\b/i],
  ["<iframe", /<iframe\b/i],
  ["javascript: URL", /javascript:/i],
  ["new Image", /new Image\s*\(/],
  ["import() of URL", /import\s*\(\s*["'`](https?:|\/\/)/],
];

/** Whole-file check: any tag with target="_blank" must also carry rel (tags can span lines). */
const BLANK_TAG = /<[^<>]*target=\{?["']_blank["']\}?[^<>]*>/g;

/** Justified exceptions: "<relative path>|<rule>" -> reason. Keep empty unless truly needed. */
const ALLOW: Record<string, string> = {
  "scripts/serve-static.mjs|absolute http(s) URL":
    "e2e-only local static server (never shipped): dummy base for new URL() parsing and a localhost log line; no outbound request",
};

describe("security scan of src/, scripts/ and next.config.*", () => {
  const targets: [string, string[]][] = [
    [ROOT, walk(ROOT)],
    [REPO, EXTRA.flatMap(walk)],
  ];
  const files = targets.flatMap(([base, fs]) => fs.map((f) => [base, f] as const));
  it("finds source files", () => {
    expect(walk(ROOT).length).toBeGreaterThan(20);
    expect(EXTRA.flatMap(walk).length).toBeGreaterThan(1);
  });

  it("has no forbidden patterns in runtime code", () => {
    const hits: string[] = [];
    for (const [base, f] of files) {
      const rel = relative(base, f);
      const raw = readFileSync(f, "utf8");
      const lines = (t: string) => t.split("\n");
      lines(raw).forEach((line, i) => {
        for (const [rule, re] of RAW_FORBIDDEN)
          if (re.test(line) && !ALLOW[`${rel}|${rule}`])
            hits.push(`${rel}:${i + 1} [${rule}] ${line.trim()}`);
      });
      lines(stripComments(raw)).forEach((line, i) => {
        for (const [rule, re] of FORBIDDEN) {
          if (re.test(line) && !ALLOW[`${rel}|${rule}`])
            hits.push(`${rel}:${i + 1} [${rule}] ${line.trim()}`);
        }
      });
      for (const m of stripComments(raw).matchAll(BLANK_TAG))
        if (!/\brel=/.test(m[0]) && !ALLOW[`${rel}|target=_blank without rel`])
          hits.push(`${rel} [target=_blank without rel] ${m[0].replace(/\s+/g, " ").slice(0, 80)}`);
    }
    expect(hits).toEqual([]);
  });
});
