import { privacyMode, safeGet, safeSet, uuid } from "./env";

const SID_KEY = "bmt_sid";
const UTM_KEY = "bmt_utm";
let memorySid: string | null = null;
let memoryUtm: Record<string, string> | null = null;

export function getSessionId(): string {
  if (!privacyMode()) {
    const s = safeGet("session", SID_KEY);
    if (s) return s;
    const id = uuid();
    if (safeSet("session", SID_KEY, id)) return id;
    memorySid = memorySid ?? id;
    return memorySid;
  }
  memorySid = memorySid ?? uuid();
  return memorySid;
}

/** utm_* params seen on the landing URL, kept for the session. */
export function getUtm(): Record<string, string> {
  if (memoryUtm) return memoryUtm;
  const out: Record<string, string> = {};
  const stored = privacyMode() ? null : safeGet("session", UTM_KEY);
  if (stored) {
    try { Object.assign(out, JSON.parse(stored)); } catch { /* ignore */ }
  }
  if (typeof window !== "undefined") {
    for (const [k, v] of new URLSearchParams(window.location.search)) {
      if (/^utm_[a-z]+$/.test(k) && v) out[k] = v.slice(0, 40);
    }
  }
  if (!privacyMode() && Object.keys(out).length) safeSet("session", UTM_KEY, JSON.stringify(out));
  memoryUtm = out;
  return out;
}

export function viewport(): "desktop" | "mobile" {
  return typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop";
}
