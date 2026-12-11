import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@intake/core"],
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
  // Don't write agent instruction files into the app; the project's AGENTS.md covers that.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
