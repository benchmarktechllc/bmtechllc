import type { SiteId } from "./types";

export function demoKey(site: SiteId, name: string): string {
  return `demo:${site}:${name}`;
}

/** Returns the keys to remove for a site scope or "all". Pure; does not touch storage. */
export function demoKeysToClear(
  keys: readonly string[],
  scope: SiteId | "all",
): string[] {
  const prefix = scope === "all" ? "demo:" : `demo:${scope}:`;
  return keys.filter((k) => k.startsWith(prefix));
}
