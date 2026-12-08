import { useEffect, useState } from "react";

/** True below the width where the header nav no longer fits (hamburger + sheet). */
export const NARROW_QUERY = "(max-width: 1179px)";

export function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}

/** Sets document.title for the route (usePageView reads it after this effect). */
export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title === "BMTech" ? title : `${title} · BMTech`;
  }, [title]);
}

/** True once the page has scrolled past the hero (or past `fallback` px on pages without one). */
export function usePastHero(fallback = 480): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const read = () => {
      const hero = document.querySelector<HTMLElement>("[data-a-hero]");
      const limit = hero ? hero.offsetTop + hero.offsetHeight : fallback;
      setPast(window.scrollY > limit);
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, [fallback]);
  return past;
}
