#!/usr/bin/env node
// Runs Lighthouse CI on one shard of the URLs in lighthouserc.json.
// Usage: node scripts/lhci-shard.mjs <shard> <total>   (shard is 1-based)
// Every URL belongs to exactly one shard (index modulo total). Runs, thresholds
// and assertions are the unchanged values from lighthouserc.json.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export function shardUrls(urls, shard, total) {
  if (!Number.isInteger(total) || total < 1) throw new Error(`invalid total: ${total}`);
  if (!Number.isInteger(shard) || shard < 1 || shard > total)
    throw new Error(`shard must be an integer from 1 to ${total}, got ${shard}`);
  return urls.filter((_, i) => i % total === shard - 1);
}

export function shardConfig(config, shard, total) {
  const urls = shardUrls(config.ci.collect.url, shard, total);
  if (urls.length === 0) throw new Error(`shard ${shard}/${total} has no URLs`);
  return { ...config, ci: { ...config.ci, collect: { ...config.ci.collect, url: urls } } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const shard = Number(process.argv[2]);
  const total = Number(process.argv[3]);
  const config = shardConfig(JSON.parse(readFileSync("lighthouserc.json", "utf8")), shard, total);
  const dir = mkdtempSync(join(tmpdir(), "lhci-shard-"));
  const file = join(dir, `lighthouserc.shard-${shard}.json`);
  writeFileSync(file, JSON.stringify(config));
  console.log(`Lighthouse shard ${shard}/${total}: ${config.ci.collect.url.length} URLs`);
  const r = spawnSync("npx", ["lhci", "autorun", `--config=${file}`], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
