import { useSyncExternalStore } from "react";

/** True while the media query matches (false on the server). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
export const useCompact = () => useMedia("(max-width: 1099px)");
