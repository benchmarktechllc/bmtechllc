import { useCallback, useEffect, useRef, useState } from "react";

const HIDE_AFTER = 80;
const UP_STEP = 8;

/** Phone tab bar: hidden after scrolling down past 80px, back on any small scroll up or at the top. */
export function useHideOnScroll(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);
  const last = useRef(0);
  const raf = useRef(0);
  useEffect(() => {
    last.current = window.scrollY;
    const run = () => {
      raf.current = 0;
      const y = Math.max(0, window.scrollY);
      const d = y - last.current;
      if (y <= 4) setHidden(false);
      else if (d > 0 && y > HIDE_AFTER) setHidden(true);
      else if (d <= -UP_STEP) setHidden(false);
      if (Math.abs(d) >= UP_STEP || y <= 4) last.current = y;
    };
    const on = () => { if (!raf.current) raf.current = requestAnimationFrame(run); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); if (raf.current) cancelAnimationFrame(raf.current); };
  }, []);
  const show = useCallback(() => setHidden(false), []);
  return [hidden, show];
}
