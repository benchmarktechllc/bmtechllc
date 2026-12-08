import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { useRoi, roiFields } from "../../shared-ui";
import { workingWeeks, cautiousFactor } from "../../engines/roi";
import { Page } from "./ui";

type RoiField = (typeof roiFields)[number];
type Row = { field: RoiField; label: string; unit: string; numberId: string; sliderId: string; numberFirst: boolean };
const ROWS: Row[] = [
  { field: "people", label: "People involved", unit: "people", numberId: "roi-people", sliderId: "b-roi-people-slider", numberFirst: true },
  { field: "hoursPerWeek", label: "Hours a week, each", unit: "hours", numberId: "roi-hours", sliderId: "b-roi-hours-slider", numberFirst: true },
  { field: "automationShare", label: "How much could be automated?", unit: "%", numberId: "b-roi-share-number", sliderId: "roi-share", numberFirst: false },
];

function Control({ r, roi }: { r: Row; roi: ReturnType<typeof useRoi> }) {
  const uid = useId();
  const b = roi.bounds[r.field];
  const v = roi.draft[r.field];
  const number = (
    <input id={`${uid}-n`} data-testid={r.numberId} type="number" inputMode="decimal" className="b-roi-num" min={b.min} max={b.max} step={b.step} value={v}
      aria-label={`${r.label} (number)`} onChange={(e) => roi.setField(r.field, e.target.value)} onBlur={() => roi.normalize(r.field)} />
  );
  const slider = (
    <input id={`${uid}-s`} data-testid={r.sliderId} type="range" min={b.min} max={b.max} step={b.step} value={v}
      aria-label={r.label} onChange={(e) => roi.setField(r.field, e.target.value)} />
  );
  return (
    <div className="b-field b-roi-ctl">
      <label className="b-label b-mono" htmlFor={`${uid}-${r.numberFirst ? "n" : "s"}`}>{r.label}</label>
      <div className="b-roi-pair">{slider}{number}<span className="b-mono b-muted">{r.unit}</span></div>
    </div>
  );
}

export default function Roi() {
  const roi = useRoi();
  const [open, setOpen] = useState(false);
  const d = roi.display;
  const i = roi.result.inputs;
  return (
    <Page title="Hours calculator" index="roi / hours saved" h1="How many hours could this give back?" lede={`Three inputs over ${workingWeeks} working weeks. A planning estimate from your own numbers, not a quote.`}>
      <section className="b-section b-wrap b-roi" aria-label="Hours calculator">
        <div className="b-roi-grid">
          <div className="b-panel b-roi-in">
            {ROWS.map((r) => <Control key={r.field} r={r} roi={roi} />)}
            <p><button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid="roi-reset" onClick={roi.reset}>Start over</button></p>
          </div>
          <div className="b-panel b-roi-out" aria-live="polite">
            <p className="b-roi-big"><span className="b-label b-mono">Hours a year on this process</span><strong className="b-roi-num-lg" data-testid="roi-annual-hours">{d.annualHours}</strong></p>
            <p className="b-roi-big"><span className="b-label b-mono">Hours back a year</span><strong className="b-roi-num-lg" data-testid="roi-recovered-hours">{d.recoveredHours}</strong></p>
            <p className="b-roi-big"><span className="b-label b-mono">Hours back a week</span><strong className="b-roi-num-md" data-testid="roi-weekly">{d.weeklyHours}</strong></p>
            <p className="b-roi-big"><span className="b-label b-mono">Our read</span><strong className="b-roi-verdict" data-testid="roi-verdict" data-verdict={roi.result.verdict}>{d.verdict}</strong></p>
          </div>
        </div>
        <div className="b-roi-actions">
          <button type="button" className="b-btn b-btn-ghost" data-testid="roi-math" aria-expanded={open} aria-controls="b-roi-math" onClick={() => setOpen((o) => !o)}>Show the math</button>
          <button type="button" className="b-btn b-btn-ghost" data-testid="roi-copy" onClick={() => void roi.copySummary()}>Copy summary</button>
          <span className="b-mono b-muted" role="status">{roi.copyStatus === "copied" ? "Copied" : roi.copyStatus === "failed" ? "Could not copy" : ""}</span>
        </div>
        <div id="b-roi-math" className="b-panel b-roi-mathpanel" hidden={!open}>
          <ol className="b-roi-steps b-mono">
            <li>{i.people} people x {i.hoursPerWeek} hours x {workingWeeks} weeks = {d.annualHours} hours a year</li>
            <li>Automatable share: {i.automationShare}% of that, from {cautiousFactor * 100}% of it (cautious) to all of it = {d.recoveredHours} hours back</li>
            <li>Spread over {workingWeeks} weeks = {d.weeklyHours} hours a week</li>
            <li>Under 2 weekly hours back is probably not worth automating yet; 2 to under 6 deserves a closer look; 6 or more could be worth fixing.</li>
          </ol>
        </div>
        <div className="b-roi-actions">
          <Link to="/start?from=roi" className="b-btn b-btn-primary" data-testid="b-roi-attach" data-nav="/start">Attach to my request</Link>
          <Link to="/start?from=roi" className="b-btn b-btn-ghost" data-testid="roi-cta" data-nav="/start">Send these numbers with an enquiry</Link>
        </div>
      </section>
    </Page>
  );
}
