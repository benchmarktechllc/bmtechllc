// Counts per variant x event, for the dev dashboard at /__ab.
import type { BmtEvent } from "./track";

export function countEvents(events: Pick<BmtEvent, "event" | "variant">[]): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = { a: {}, b: {}, c: {} };
  for (const e of events) {
    if (!out[e.variant]) continue;
    out[e.variant][e.event] = (out[e.variant][e.event] ?? 0) + 1;
  }
  return out;
}

/** Sessions with at least one of the given events, per variant. */
export function sessionsWith(events: Pick<BmtEvent, "event" | "variant" | "sessionId">[], names: string[]): Record<string, number> {
  const sets: Record<string, Set<string>> = { a: new Set(), b: new Set(), c: new Set() };
  for (const e of events) if (names.includes(e.event) && sets[e.variant]) sets[e.variant].add(e.sessionId);
  return { a: sets.a.size, b: sets.b.size, c: sets.c.size };
}
