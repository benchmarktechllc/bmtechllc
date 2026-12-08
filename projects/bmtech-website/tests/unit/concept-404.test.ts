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

const CONCEPTS = ["blueprint", "control-room"] as const;

function seed(out: string, concept: string, html: string) {
  mkdirSync(path.join(out, concept, "page-not-found"), { recursive: true });
  writeFileSync(path.join(out, concept, "page-not-found", "index.html"), html);
}

describe("scripts/concept-404.mjs", () => {
  it("exits 1 with a message when both source pages are missing", () => {
    const out = tmp();
    const r = run(out);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/missing/);
    for (const c of CONCEPTS) expect(existsSync(path.join(out, c, "404.html"))).toBe(false);
  });

  it.each(CONCEPTS)("exits 1 and names the path when only %s is missing", (missing) => {
    const out = tmp();
    for (const c of CONCEPTS) if (c !== missing) seed(out, c, `<h1>${c}</h1>\n`);
    const r = run(out);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(missing);
  });

  it("copies each concept's page-not-found/index.html to its own 404.html and exits 0", () => {
    const out = tmp();
    for (const c of CONCEPTS) seed(out, c, `<!doctype html><h1>Not found ${c}</h1>\n`);
    const r = run(out);
    expect(r.status).toBe(0);
    for (const c of CONCEPTS)
      expect(readFileSync(path.join(out, c, "404.html"), "utf8")).toBe(
        `<!doctype html><h1>Not found ${c}</h1>\n`,
      );
  });
});
