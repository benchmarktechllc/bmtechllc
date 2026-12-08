// Always on: window.__bmtEvents (this page load) and localStorage.bmt_events (all loads). Memory only in privacy mode.
import { privacyMode, safeGet, safeSet } from "../env";
import type { BmtEvent } from "../track";

export const EVENTS_KEY = "bmt_events";
const MAX_STORED = 2000;

if (typeof window !== "undefined" && !Array.isArray(window.__bmtEvents)) window.__bmtEvents = [];

export function readStoredEvents(): BmtEvent[] {
  const raw = safeGet("local", EVENTS_KEY);
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? (v as BmtEvent[]) : [];
  } catch {
    return [];
  }
}

export function localTransport(e: BmtEvent): void {
  (window.__bmtEvents ??= []).push(e);
  if (privacyMode()) return;
  const all = readStoredEvents();
  all.push(e);
  safeSet("local", EVENTS_KEY, JSON.stringify(all.length > MAX_STORED ? all.slice(-MAX_STORED) : all));
}
