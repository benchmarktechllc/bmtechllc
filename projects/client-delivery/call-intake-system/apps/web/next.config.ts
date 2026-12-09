import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@intake/core"],
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
};

export default config;
