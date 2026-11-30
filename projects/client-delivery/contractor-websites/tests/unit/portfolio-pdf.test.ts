import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ROOT, readText } from "./helpers/css";

describe("portfolio PDF artifact", () => {
  const pdf = path.join(ROOT, "public/vance/portfolio.pdf");

  it("exists, is a PDF and is larger than 10 KB", () => {
    expect(existsSync(pdf), "public/vance/portfolio.pdf").toBe(true);
    expect(readFileSync(pdf).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(statSync(pdf).size).toBeGreaterThan(10 * 1024);
  });

  it("package.json has the make:pdf script", () => {
    const scripts = JSON.parse(readText("package.json")).scripts;
    expect(scripts["make:pdf"]).toBe("node scripts/make-pdf.mjs");
  });

  it("scripts/make-pdf.mjs exists", () => {
    expect(existsSync(path.join(ROOT, "scripts/make-pdf.mjs"))).toBe(true);
  });
});
