// Only active when VITE_EVENTS_URL is set. Batches events and sends them with sendBeacon (fetch keepalive fallback).
import type { BmtEvent } from "../track";

const BATCH = 10;
const FLUSH_MS = 5000;
let queue: BmtEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let wired = false;

export const eventsUrl = (): string => (import.meta.env.VITE_EVENTS_URL ?? "").trim();

export function flushEvents(): void {
  const url = eventsUrl();
  if (!url || queue.length === 0) return;
  const batch = queue.slice(0, 50);
  queue = queue.slice(50);
  if (timer) { clearTimeout(timer); timer = null; }
  const body = JSON.stringify(batch);
  let sent = false;
  try {
    if (typeof navigator.sendBeacon === "function") sent = navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
  } catch { /* fall through */ }
  if (!sent) {
    try {
      void fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    } catch { /* never break the page */ }
  }
  if (queue.length) flushEvents();
}

export function httpTransport(e: BmtEvent): void {
  if (!eventsUrl()) return;
  if (!wired && typeof document !== "undefined") {
    wired = true;
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushEvents(); });
    window.addEventListener("pagehide", flushEvents);
  }
  queue.push(e);
  if (queue.length >= BATCH) flushEvents();
  else if (!timer) timer = setTimeout(flushEvents, FLUSH_MS);
}
