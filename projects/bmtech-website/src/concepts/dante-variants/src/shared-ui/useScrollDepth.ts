import { useEffect } from "react";
import { startScrollDepth } from "../analytics/scroll";

/** Fires scroll_depth at 25, 50, 75 and 100 percent. Mount on the home page only. */
export function useScrollDepth(enabled = true): void {
  useEffect(() => (enabled ? startScrollDepth() : undefined), [enabled]);
}
