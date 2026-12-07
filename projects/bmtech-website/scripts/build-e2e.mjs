#!/usr/bin/env node
// Builds the static export twice (root + sub-path) into e2e-dist/, and leaves
// a root-build `out/` for Lighthouse CI. Sequential: both builds share .next/ and out/.
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, renameSync } from "node:fs";

function build(basePath) {
  rmSync("out", { recursive: true, force: true });
  const r = spawnSync("npx", ["next", "build"], {
    stdio: "inherit",
    env: { ...process.env, BASE_PATH: basePath },
  });
  if (r.status !== 0) {
    console.error(`next build failed (BASE_PATH=${JSON.stringify(basePath)})`);
    process.exit(r.status ?? 1);
  }
}

rmSync("e2e-dist", { recursive: true, force: true });
mkdirSync("e2e-dist", { recursive: true });

build("/preview/e2e");
renameSync("out", "e2e-dist/sub");

build("");
cpSync("out", "e2e-dist/root", { recursive: true }); // out/ stays as the root build for lhci
console.log("e2e-dist/root, e2e-dist/sub and out/ (root build) ready");
