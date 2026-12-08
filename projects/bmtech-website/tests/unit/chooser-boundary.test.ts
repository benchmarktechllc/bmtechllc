/** Slice 15: the "/" chooser is neutral. It owns its --ch- tokens and never touches a concept. */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const app = path.resolve(__dirname, "../../src/app");
const cssFile = ["chooser.css", "chooser.module.css"]
  .map((f) => path.join(app, f))
  .find((f) => existsSync(f));
const files = [path.join(app, "page.tsx"), ...(cssFile ? [cssFile] : [])];

describe("chooser boundary", () => {
  it("src/app/chooser.css exists and defines --ch- tokens", () => {
    expect(existsSync(path.join(app, "chooser.css")), "src/app/chooser.css").toBe(true);
    const css = readFileSync(path.join(app, "chooser.css"), "utf8");
    expect(css).toMatch(/--ch-[a-z0-9-]+\s*:/);
  });

  it.each(files.map((f) => [path.relative(app, f), f]))("%s has no concept imports", (_n, f) => {
    const src = readFileSync(f as string, "utf8");
    expect(src).not.toMatch(/concepts\/(blueprint|control-room)/);
    expect(src).not.toMatch(/from\s+["'][^"']*concepts\//);
    expect(src).not.toMatch(/@import\s+[^;]*concepts\//);
  });

  it.each(files.map((f) => [path.relative(app, f), f]))("%s has no --bp-/--cr- tokens", (_n, f) => {
    expect(readFileSync(f as string, "utf8")).not.toMatch(/--(bp|cr)-/);
  });
});
