import type { NextConfig } from "next";

const basePath = process.env.BASE_PATH ?? "";

if (basePath !== "" && (!basePath.startsWith("/") || basePath.endsWith("/"))) {
  throw new Error(
    `Invalid BASE_PATH ${JSON.stringify(basePath)}: must be empty, or start with "/" and have no trailing slash.`,
  );
}

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath,
  assetPrefix: basePath,
};

export default nextConfig;
