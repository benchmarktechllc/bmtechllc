// Scroll depth milestones (25, 50, 75, 100) for the home page, each fired once per start.
import { track } from "./track";

export const DEPTHS = [25, 50, 75, 100] as const;

/** Milestones newly reached at this scroll ratio (0..1) that are not in `fired`. */
export function newDepths(ratio: number, fired: ReadonlySet<number>): number[] {
  const pct = ratio >= 0.98 ? 100 : ratio * 100;
  return DEPTHS.filter((d) => pct >= d && !fired.has(d));
}

export function startScrollDepth(): () => void {
  const fired = new Set<number>();
  let queued = false;
  const check = () => {
    queued = false;
    const doc = document.documentElement;
    const total = doc.scrollHeight;
    if (total <= 0) return;
    const ratio = (window.scrollY + window.innerHeight) / total;
    for (const d of newDepths(ratio, fired)) {
      fired.add(d);
      track("scroll_depth", { depth: d });
    }
  };
  const onScroll = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(check);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}
