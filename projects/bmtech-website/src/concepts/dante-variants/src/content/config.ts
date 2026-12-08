// Single-value site configuration. Open items are marked with their placeholder id.

/**
 * Scheduling link (Cal.com), owner-confirmed 2026-12-06. The ONE config value for scheduling; change it here only.
 * Embedding is allowed; no other Cal.com calls (no API). The profile link is derived from this value.
 */
export const SCHEDULING_URL = "https://cal.com/bmtech/30min";
export const SCHEDULING_PROFILE_URL = SCHEDULING_URL.replace(/\/[^/]+$/, "");
export const schedulingIsPlaceholder = false;

export const ORG_URL = "https://github.com/benchmarktechllc";
export const PORTAL_ORIGIN = "https://benchmarktechllc.github.io";
