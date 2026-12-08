import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { track } from "../analytics/track";

let clicksWired = false;
// nav_click is queued and flushed in the same task as the page_view it causes, so a reader never sees one without the other.
let pendingNav: string[] = [];
let flushTimer = 0;
export function flushPendingNav(): void {
  window.clearTimeout(flushTimer);
  const q = pendingNav; pendingNav = [];
  for (const target of q) track("nav_click", { target });
}
function wireClicks() {
  if (clicksWired) return;
  clicksWired = true;
  document.addEventListener("click", (ev) => {
    const t = ev.target as Element | null;
    if (!t || !t.closest) return;
    const cta = t.closest<HTMLElement>("[data-cta]");
    if (cta) track("cta_click", { cta_id: cta.dataset.cta ?? "", location: cta.dataset.ctaLocation ?? "unknown" });
    const nav = t.closest<HTMLElement>("[data-nav]");
    if (nav) {
      pendingNav.push(nav.dataset.nav || (nav as HTMLAnchorElement).pathname || "");
      window.clearTimeout(flushTimer);
      flushTimer = window.setTimeout(flushPendingNav, 300); // no route change followed (same page or external link)
    }
  }, true); // capture phase: still counts clicks inside dialogs/sheets that stop propagation or unmount on click
}

/**
 * Mount once per variant App (inside the router). Fires page_view on every route change (after the page has set
 * document.title) and installs the delegated click tracking:
 *   data-cta="<cta_id>" data-cta-location="<hero|nav|section id|sticky|footer>"  -> cta_click
 *   data-nav="<target>"                                                           -> nav_click
 * Do not also call track() for these clicks.
 */
export function usePageView(): void {
  const { pathname } = useLocation();
  useEffect(wireClicks, []);
  useEffect(() => {
    const id = window.setTimeout(() => { track("page_view", { title: document.title.slice(0, 40) }); flushPendingNav(); }, 0);
    return () => window.clearTimeout(id);
  }, [pathname]);
}
