import type { NextConfig } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

const original = process.env.BASE_PATH;

async function loadConfig(basePath: string) {
  vi.resetModules();
  process.env.BASE_PATH = basePath;
  const mod = await import("../../next.config");
  const cfg: unknown = mod.default;
  if (typeof cfg === "function") {
    return (await (cfg as (phase: string, ctx: { defaultConfig: object }) => unknown)(
      "phase-production-build",
      { defaultConfig: {} },
    )) as NextConfig;
  }
  return cfg as NextConfig;
}

afterEach(() => {
  if (original === undefined) delete process.env.BASE_PATH;
  else process.env.BASE_PATH = original;
});

describe("next.config.ts BASE_PATH handling", () => {
  it.each(["foo", "/foo/"])("throws for invalid BASE_PATH %j", async (value) => {
    const err = await loadConfig(value).then(
      () => null,
      (e: unknown) => e as Error,
    );
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).not.toMatch(/Cannot find module/);
  });

  it("accepts an empty BASE_PATH as a static export with no prefix", async () => {
    const cfg = await loadConfig("");
    expect(cfg.output).toBe("export");
    expect(cfg.trailingSlash).toBe(true);
    expect(cfg.images?.unoptimized).toBe(true);
    expect(cfg.basePath || "").toBe("");
  });

  it("accepts /preview/e2e and applies it to basePath and assetPrefix", async () => {
    const cfg = await loadConfig("/preview/e2e");
    expect(cfg.basePath).toBe("/preview/e2e");
    expect(cfg.assetPrefix).toBe("/preview/e2e");
  });
});
