import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { industries, solutionBySlug, solutions, type Solution } from "../../content";
import type { SolutionSlug } from "../../content";
import { Placeholder } from "../../shared-ui";
import { DemoFor, SimChips } from "./Demos";
import Drawer, { NO_DEMO, SolutionCopy } from "./Drawer";
import { CtaBand, Page, Section, plain } from "./ui";

const CAPS: { id: string; label: string; slug: SolutionSlug }[] = [
  { id: "agents", label: "Agents", slug: "intake-triage" },
  { id: "knowledge", label: "Knowledge", slug: "knowledge-assistant" },
  { id: "documents", label: "Documents", slug: "document-intelligence" },
  { id: "dashboards", label: "Dashboards", slug: "ops-dashboards" },
  { id: "monitoring", label: "Monitoring", slug: "research-digests" },
  { id: "build", label: "Build", slug: "build-handover" },
];
const INDS = industries.filter((i) => i.slug !== "other");

function Chip({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="b-pill">
      <input type="checkbox" data-testid={id} checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

export default function Solutions() {
  const [q] = useSearchParams();
  const initInd = q.get("industry");
  const [caps, setCaps] = useState<string[]>([]);
  const [inds, setInds] = useState<string[]>(INDS.some((i) => i.slug === initInd) ? [initInd as string] : []);
  const [open, setOpen] = useState<Solution | null>(null);
  const toggle = (set: (f: (a: string[]) => string[]) => void, v: string) => set((a) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v]));
  const shown = useMemo(() => solutions.filter((s) => {
    const capOk = caps.length === 0 || caps.some((c) => CAPS.find((x) => x.id === c)?.slug === s.slug);
    const indOk = inds.length === 0 || inds.some((i) => industries.find((x) => x.slug === i)?.recommendedSolutions.includes(s.slug));
    return capOk && indOk;
  }), [caps, inds]);
  const filtered = caps.length + inds.length > 0;
  const clear = () => { setCaps([]); setInds([]); };
  return (
    <Page title="Solutions" index="solutions / catalog" h1="Six things we build" lede="Filter by what you need done or by your kind of business. Open any card to see its demo or details.">
      <section className="b-wrap b-filters" aria-label="Filters">
        <fieldset className="b-fieldset b-filter-group">
          <legend className="b-label b-mono">Capability</legend>
          <div className="b-chips">
            {CAPS.map((c) => <Chip key={c.id} id={`b-chip-cap-${c.id}`} label={c.label} checked={caps.includes(c.id)} onChange={() => toggle(setCaps, c.id)} />)}
          </div>
        </fieldset>
        <fieldset className="b-fieldset b-filter-group">
          <legend className="b-label b-mono">Industry</legend>
          <div className="b-chips">
            {INDS.map((i) => <Chip key={i.slug} id={`b-chip-ind-${i.slug}`} label={i.name} checked={inds.includes(i.slug)} onChange={() => toggle(setInds, i.slug)} />)}
          </div>
        </fieldset>
        <div className="b-filter-bar">
          <p className="b-mono b-muted" role="status" data-testid="b-sol-count">Showing {shown.length} of {solutions.length}</p>
          {filtered && shown.length > 0 ? <button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid="b-clear" onClick={clear}>Clear filters</button> : null}
        </div>
      </section>
      <section className="b-wrap b-grid-sec" aria-label="Solutions">
        {shown.length === 0 ? (
          <div className="b-panel b-empty" data-testid="b-sol-empty">
            <h2 className="b-h4">Nothing matches both filters</h2>
            <p className="b-muted">No solution is recommended for that combination yet. Clear the filters to see all six.</p>
            <p><button type="button" className="b-btn b-btn-primary" data-testid="b-clear" onClick={clear}>Clear filters</button></p>
          </div>
        ) : (
          <ul className="b-sol-grid">
            {shown.map((s) => (
              <li key={s.slug} className="b-panel b-sol" data-testid="b-sol-card" data-slug={s.slug}>
                <h2 className="b-h4">{s.name}</h2>
                <p className="b-muted b-sol-sum">{s.summary}</p>
                <p className="b-mono b-muted b-sol-proof">Real build: {plain(s.proof.label)} <Placeholder id="PH-16" /></p>
                <div className="b-sol-actions">
                  <button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid={`b-sol-try-${s.slug}`} aria-label={`${s.demo && s.slug !== NO_DEMO ? "Try it" : "See details"}: ${s.name}`} onClick={() => setOpen(s)}>{s.demo && s.slug !== NO_DEMO ? "Try it" : "See details"}</button>
                  <Link to={`/solutions/${s.slug}`} className="b-link b-link-sm">Details</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <CtaBand />
      {open ? <Drawer solution={open} onClose={() => setOpen(null)} /> : null}
    </Page>
  );
}

export function SolutionPage() {
  const slug = useParams().slug ?? "";
  const s = solutionBySlug(slug);
  if (!s) return <Page title="Solution not found" index="solutions" h1="That solution does not exist" lede={<Link to="/solutions" className="b-link">See all six solutions</Link>}><></></Page>;
  const fits = industries.filter((i) => i.slug !== "other" && i.recommendedSolutions.includes(s.slug));
  return (
    <Page title={s.name} index="solutions / detail" h1={s.name} lede={s.summary}>
      {s.slug === NO_DEMO ? (
        <section className="b-wrap b-grid-sec" aria-label="Overview"><SolutionCopy s={s} /></section>
      ) : s.demo ? (
        <section className="b-wrap b-grid-sec" aria-label="Demo">
          <SimChips />
          <div className="b-canvas b-canvas-drawer"><DemoFor demo={s.demo} /></div>
        </section>
      ) : null}
      <Section id="b-sol-real" title="Where it is real">
        <ul className="b-facts">
          <li className="b-panel b-fact"><p className="b-mono b-muted">Real build</p><p>{plain(s.proof.label)} <Placeholder id="PH-16" /></p></li>
          {s.slug === NO_DEMO ? null : s.demo ? <li className="b-panel b-fact"><p className="b-mono b-muted">The demo above</p><p>Runs in your browser on sample data. Nothing is sent anywhere, and it gives the same result each time.</p></li> : <li className="b-panel b-fact"><p className="b-mono b-muted">What to look at</p><p>A walkthrough of this solution is covered on a call.</p></li>}
          <li className="b-panel b-fact"><p className="b-mono b-muted">Recommended for</p><p>{fits.length ? fits.map((i, n) => <span key={i.slug}>{n ? ", " : ""}<Link to={`/industries#${i.slug}`}>{i.name}</Link></span>) : "Any of the three kinds of business we work with."}</p></li>
        </ul>
      </Section>
      <CtaBand />
    </Page>
  );
}
