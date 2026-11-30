// Marrow seed data for e2e assertions. Imported lazily (inside tests) through the typed
// data module, so a missing or malformed seed fails one test and the parsers vet the data.
export async function loadMarrow() {
  const m = await import("@/data/marrow");
  return {
    estimateRates: m.estimateRates,
    beforeAfter: m.beforeAfter,
    gallery: m.gallery,
    home: m.home,
    testimonials: m.testimonials,
  };
}

/** U+2013 with spaces, as formatRange writes it. */
export const range = (low: string, high: string): string => `${low} – ${high}`;

/** Pinned estimator results (docs/superpowers/plans/2026-11-30-slice-3-marrow.md). */
export const DEFAULT_RANGE = range("$71,300", "$90,700"); // kitchen, 180 sq ft, essential
export const PRIMARY_PREMIUM_RANGE = range("$78,400", "$99,800"); // primary bath, 120, premium
export const PRIMARY_PREMIUM_BASE = "$89,100";
export const HEATED_RANGE = range("$81,200", "$103,400"); // + heated floors
export const KITCHEN_PREMIUM_RANGE = range("$96,200", "$122,500"); // kitchen, 180, premium
export const KITCHEN_BESPOKE_RANGE = range("$128,300", "$163,300"); // kitchen, 180, bespoke

export const SQFT_MESSAGE = "Enter a whole number from 30 to 1,500";

export const HANDOFF_QUERY =
  "room=primary-bath&sqft=120&tier=premium&options=heated-floors";
export const HANDOFF_HREF = `/marrow/consult?${HANDOFF_QUERY}`;
