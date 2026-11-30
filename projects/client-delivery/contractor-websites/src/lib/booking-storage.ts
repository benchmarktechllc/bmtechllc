import { demoKey } from "./demo-storage";
import type { SiteId, Slot } from "./types";

export function bookingsKey(site: SiteId): string {
  return demoKey(site, "bookings");
}

/** Corrupt or unexpected values parse to []. */
export function parseBookedIds(raw: string | null): string[] {
  if (raw === null) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v) || !v.every((x) => typeof x === "string")) return [];
    return [...new Set(v as string[])];
  } catch {
    return [];
  }
}

export function withBooked(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? [...ids] : [...ids, id];
}

export function hideBooked(slots: Slot[], ids: readonly string[]): Slot[] {
  const hidden = new Set(ids);
  return slots.filter((s) => !hidden.has(s.id));
}
