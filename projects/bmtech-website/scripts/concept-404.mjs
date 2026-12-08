#!/usr/bin/env node
// Copies the Blueprint 404 source page to out/blueprint/404.html so static hosts that
// serve the nearest 404.html (for example Cloudflare Pages) show it under /blueprint/.
// Usage: node scripts/concept-404.mjs [outDir]  (default: out)
import { copyFileSync, existsSync } from "node:fs";
import path from "node:path";

const out = path.resolve(process.argv[2] ?? "out");
const src = path.join(out, "blueprint", "page-not-found", "index.html");
const dest = path.join(out, "blueprint", "404.html");
if (!existsSync(src)) {
  console.error(`concept-404: missing ${src}`);
  process.exit(1);
}
copyFileSync(src, dest);
console.log(`concept-404: ${path.relative(process.cwd(), dest)} written`);
