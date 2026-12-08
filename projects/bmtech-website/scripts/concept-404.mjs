#!/usr/bin/env node
// Copies each concept's 404 source page to out/<concept>/404.html so static hosts that
// serve the nearest 404.html (for example Cloudflare Pages) show it under /<concept>/.
// Usage: node scripts/concept-404.mjs [outDir]  (default: out)
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

const CONCEPTS = ["blueprint", "control-room"];
const out = path.resolve(process.argv[2] ?? "out");

const missing = CONCEPTS.map((c) => path.join(out, c, "page-not-found", "index.html")).filter(
  (p) => !existsSync(p),
);
if (missing.length > 0) {
  for (const p of missing) console.error(`concept-404: missing ${p}`);
  process.exit(1);
}
for (const c of CONCEPTS) {
  const dest = path.join(out, c, "404.html");
  copyFileSync(path.join(out, c, "page-not-found", "index.html"), dest);
  console.log(`concept-404: ${path.relative(process.cwd(), dest)} written`);
}
