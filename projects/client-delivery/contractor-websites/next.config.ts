import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: false,
  experimental: {
    // Keeps each site's font CSS out of chunks shared with other routes, so a
    // site only preloads its own font files.
    cssChunking: { type: "graph", requestCost: 1000 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
