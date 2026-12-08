import { baseUrl } from "../variant-path";
import { useEffect, useState } from "react";
import { countEvents, sessionsWith } from "../analytics/counts";
import { readStoredEvents } from "../analytics/transports/local";
import type { BmtEvent } from "../analytics/track";
import { VARIANTS } from "../variant-path";

// Review tool only. Off in every build unless VITE_SHOW_AB=1 is set at build or dev-server start (the public site has no
// /__ab page and no variant switch). It reads only this browser's storage.
export const abEnabled = (): boolean => import.meta.env.VITE_SHOW_AB === "1";

const NAMES = [
  "variant_assigned", "page_view", "cta_click", "nav_click", "demo_start", "demo_complete", "demo_approve", "roi_start", "roi_complete",
  "roi_copy", "assessment_start", "assessment_step", "assessment_complete", "intake_start", "intake_step", "intake_submit", "intake_details",
  "schedule_open", "schedule_confirm", "industry_select", "case_study_open", "insight_open", "scroll_depth",
];
const COMPOSITE = ["intake_start", "assessment_complete", "roi_complete", "demo_complete"];
const PRIMARY = ["intake_submit", "schedule_confirm"];

/** Dashboard for /__ab: counts per variant and event from localStorage.bmt_events (see abEnabled). */
export function AbDashboard() {
  const [events, setEvents] = useState<BmtEvent[]>(() => (abEnabled() ? readStoredEvents() : []));
  useEffect(() => {
    if (!abEnabled()) return;
    const read = () => setEvents(readStoredEvents());
    const id = window.setInterval(read, 1000);
    window.addEventListener("storage", read);
    return () => { window.clearInterval(id); window.removeEventListener("storage", read); };
  }, []);
  if (!abEnabled()) return null;

  const counts = countEvents(events);
  const all = sessionsWith(events, NAMES);
  const primary = sessionsWith(events, PRIMARY);
  const composite = sessionsWith(events, COMPOSITE);
  const rate = (n: number, d: number) => (d ? `${((n / d) * 100).toFixed(1)}%` : "n/a");
  return (
    <section aria-label="A/B event counts" data-ab-dashboard>
      <nav aria-label="Switch variant" data-ab-switch>
        <strong>Switch variant: </strong>
        {VARIANTS.map((v) => <a key={v} href={`${baseUrl()}?v=${v}`} data-testid={`ab-switch-${v}`}>{v.toUpperCase()}</a>)}{" "}
        <a href={`${baseUrl()}?v=reset`} data-testid="ab-switch-reset">Reset assignment</a>
      </nav>
      <h2>Events per variant</h2>
      <table>
        <thead>
          <tr><th scope="col">Event</th>{VARIANTS.map((v) => <th scope="col" key={v}>{v.toUpperCase()}</th>)}</tr>
        </thead>
        <tbody>
          {NAMES.map((n) => (
            <tr key={n} data-ab-event={n}>
              <th scope="row">{n}</th>
              {VARIANTS.map((v) => <td key={v} data-ab-variant={v} data-testid={`ab-count-${v}-${n}`}>{counts[v][n] ?? 0}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Funnel (sessions)</h2>
      <table>
        <thead>
          <tr><th scope="col">Measure</th>{VARIANTS.map((v) => <th scope="col" key={v}>{v.toUpperCase()}</th>)}</tr>
        </thead>
        <tbody>
          <tr data-ab-funnel="sessions"><th scope="row">Sessions with any event</th>{VARIANTS.map((v) => <td key={v}>{all[v]}</td>)}</tr>
          <tr data-ab-funnel="composite"><th scope="row">Leading composite</th>{VARIANTS.map((v) => <td key={v}>{composite[v]} ({rate(composite[v], all[v])})</td>)}</tr>
          <tr data-ab-funnel="primary"><th scope="row">Qualified lead (intake_submit or schedule_confirm)</th>{VARIANTS.map((v) => <td key={v}>{primary[v]} ({rate(primary[v], all[v])})</td>)}</tr>
        </tbody>
      </table>
    </section>
  );
}
