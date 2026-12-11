import type { NextConfig } from "next";

/**
 * Sent on every response. The dashboard can be reached through a public quick
 * tunnel behind the staff login (docs/DECISIONS.md), so: no framing, no
 * sniffing, no search indexing, HTTPS only. No `includeSubDomains` on HSTS:
 * the quick-tunnel host is a shared domain. The CSP leaves out script-src on
 * purpose (Next's inline hydration scripts would need nonces); it blocks
 * framing, plugins, base-tag and form-target tricks.
 */
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Referrer-Policy", value: "no-referrer" },
];

const config: NextConfig = {
  transpilePackages: ["@intake/core"],
  serverExternalPackages: ["postgres"],
  poweredByHeader: false,
  // Don't write agent instruction files into the app; the project's AGENTS.md covers that.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
