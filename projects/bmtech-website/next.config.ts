import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const basePath = process.env.BASE_PATH ?? "";

if (basePath !== "" && (!basePath.startsWith("/") || basePath.endsWith("/"))) {
  throw new Error(
    `Invalid BASE_PATH ${JSON.stringify(basePath)}: must be empty, or start with "/" and have no trailing slash.`,
  );
}

export default function config(phase: string): NextConfig {
  // The core-flow harness (page.harness.tsx) is routed only in dev or when BMTECH_HARNESS=1,
  // so the production export never contains it. See docs/DECISIONS.md (Architecture).
  const harness = phase === PHASE_DEVELOPMENT_SERVER || process.env.BMTECH_HARNESS === "1";
  return {
    output: "export",
    trailingSlash: true,
    images: { unoptimized: true },
    basePath,
    assetPrefix: basePath,
    pageExtensions: harness
      ? ["tsx", "ts", "jsx", "js", "harness.tsx"]
      : ["tsx", "ts", "jsx", "js"],
  };
}
