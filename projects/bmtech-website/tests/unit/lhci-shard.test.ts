import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script without types
import { shardConfig, shardUrls } from "../../scripts/lhci-shard.mjs";

const config = JSON.parse(readFileSync("lighthouserc.json", "utf8"));
const urls: string[] = config.ci.collect.url;

describe("lhci shards", () => {
  for (const total of [1, 2, 4, 5]) {
    it(`cover every URL exactly once with ${total} shards`, () => {
      const all = Array.from({ length: total }, (_, i) => shardUrls(urls, i + 1, total)).flat();
      expect([...all].sort()).toEqual([...urls].sort());
    });
  }

  it("keeps runs, settings, assertions and upload unchanged", () => {
    const s = shardConfig(config, 2, 4);
    expect(s.ci.assert).toEqual(config.ci.assert);
    expect(s.ci.upload).toEqual(config.ci.upload);
    expect(s.ci.collect.numberOfRuns).toBe(config.ci.collect.numberOfRuns);
    expect(s.ci.collect.settings).toEqual(config.ci.collect.settings);
    expect(s.ci.collect.staticDistDir).toBe(config.ci.collect.staticDistDir);
  });

  it("rejects invalid shard numbers", () => {
    expect(() => shardUrls(urls, 0, 4)).toThrow();
    expect(() => shardUrls(urls, 5, 4)).toThrow();
    expect(() => shardUrls(urls, 1, 0)).toThrow();
  });
});
