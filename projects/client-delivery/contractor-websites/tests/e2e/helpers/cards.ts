import type { ShowcaseCard } from "@/lib/types";

/**
 * Loads the showcase seed data lazily so a missing module fails the tests that need it
 * rather than the whole Playwright load phase.
 */
export async function loadShowcaseCards(): Promise<ShowcaseCard[]> {
  const mod = await import("@/data/showcase");
  return mod.showcaseCards;
}
