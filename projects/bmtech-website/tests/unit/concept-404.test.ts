import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const script = path.resolve(__dirname, "../../scripts/concept-404.mjs");
const dirs: string[] = [];

function tmp(): string {
  const d = realpathSync(mkdtempSync(path.join(os.tmpdir(), "concept404-")));
  dirs.push(d);
  return d;
}

function run(outDir: string) {
  return spawnSync(process.execPath, [script, outDir], { encoding: "utf8" });
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("scripts/concept-404.mjs", () => {
  it("exits 1 with a message when the source page is missing", () => {
    const out = tmp();
    const r = run(out);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/missing/);
    expect(existsSync(path.join(out, "blueprint", "404.html"))).toBe(false);
  });

  it("copies page-not-found/index.html to blueprint/404.html and exits 0", () => {
    const out = tmp();
    const html = "<!doctype html><h1>Not found</h1>\n";
    mkdirSync(path.join(out, "blueprint", "page-not-found"), { recursive: true });
    writeFileSync(path.join(out, "blueprint", "page-not-found", "index.html"), html);
    const r = run(out);
    expect(r.status).toBe(0);
    expect(readFileSync(path.join(out, "blueprint", "404.html"), "utf8")).toBe(html);
  });
});
