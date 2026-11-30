import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: false,
  experimental: {
    // Graph chunking keeps each site's font CSS out of unrelated Turbopack
    // routes. Webpack uses Next's compatible default instead.
    cssChunking: process.env.TURBOPACK
      ? { type: "graph", requestCost: 1000 }
      : true,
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
