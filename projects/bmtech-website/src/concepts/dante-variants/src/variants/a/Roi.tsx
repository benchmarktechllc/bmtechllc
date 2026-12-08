import { useState } from "react";
import { Link } from "react-router-dom";
import { setLatestRoi } from "../../shared-ui/store";
import { useRoi, type RoiField } from "../../shared-ui/useRoi";
import { Block, Page } from "./ui";

const FIELDS: { f: RoiField; id: string; label: string; step: number }[] = [
  { f: "people", id: "roi-people", label: "People involved", step: 1 },
  { f: "hoursPerWeek", id: "roi-hours", label: "Hours a week, each", step: 0.5 },
];

export default function Roi() {
  const r = useRoi();
  const [math, setMath] = useState(false);
  const b = r.bounds;
  return (
    <Page title="Work out your hours saved" lede="Three numbers in, hours out. This reports time only, never money. It is a rough check on whether a process is worth fixing.">
      <section className="a-block a-roi-page" aria-label="Calculator">
        <form className="a-roi-form" noValidate onSubmit={(e) => e.preventDefault()}>
          {FIELDS.map(({ f, id, label, step }) => (
            <div key={id} className="a-roi-field">
              <label className="a-label" htmlFor={id}>{label}</label>
              <input id={id} data-testid={id} type="number" inputMode="decimal" className="a-field" step={step} min={b[f].min} max={b[f].max}
                value={r.draft[f]} onChange={(e) => r.setField(f, e.target.value)} onBlur={() => r.normalize(f)} />
              <span className="a-note">{b[f].min} to {b[f].max}</span>
            </div>
          ))}
          <div className="a-roi-field">
            <label className="a-label" htmlFor="roi-share">How much could be automated? <strong>{r.draft.automationShare}%</strong></label>
            <input id="roi-share" data-testid="roi-share" type="range" className="a-range" min={b.automationShare.min} max={b.automationShare.max} step={1}
              value={r.draft.automationShare} onChange={(e) => r.setField("automationShare", e.target.value)} onBlur={() => r.normalize("automationShare")} />
            <span className="a-note">{b.automationShare.min}% to {b.automationShare.max}%</span>
          </div>
          <div className="a-cta-row">
            <button type="button" className="a-btn a-btn-ghost" data-testid="roi-reset" onClick={r.reset}>Start over</button>
          </div>
        </form>
        <div className="a-roi-out" aria-live="polite">
          <dl className="a-roi a-roi-big">
            <div><dt>Hours a year on this process</dt><dd data-testid="roi-annual-hours">{r.display.annualHours}</dd></div>
            <div><dt>Hours back each year</dt><dd data-testid="roi-recovered-hours">{r.display.recoveredHours}</dd></div>
            <div><dt>Hours back each week</dt><dd data-testid="roi-weekly">{r.display.weeklyHours}</dd></div>
          </dl>
          <p className="a-verdict" data-testid="roi-verdict" data-verdict={r.result.verdict}>{r.display.verdict}</p>
          <button type="button" className="a-btn a-btn-ghost" data-testid="roi-math" aria-expanded={math} aria-controls="roi-math-panel" onClick={() => setMath((v) => !v)}>Show the math</button>
          {math ? (
            <div id="roi-math-panel" className="a-math">
              <p>Hours a year = people × hours a week × 46 working weeks.</p>
              <p>Hours back = hours a year × share × 0.6, up to hours a year × share. The low end allows for the part that still needs a person.</p>
              <p>Under 2 hours back a week reads as not worth automating yet, 2 to under 6 as worth a closer look, 6 or more as worth fixing.</p>
            </div>
          ) : null}
          <div className="a-cta-row">
            <button type="button" className="a-btn a-btn-ghost" data-testid="roi-copy" onClick={() => void r.copySummary()}>Copy summary</button>
            <span className="a-status-quiet" role="status">{r.copyStatus === "copied" ? "Copied" : r.copyStatus === "failed" ? "Could not copy" : ""}</span>
            <Link to="/contact?from=roi" className="a-btn a-btn-primary" data-testid="roi-cta" onClick={() => setLatestRoi({ inputs: r.result.inputs, annualHours: r.result.annualHours, recoveredHours: r.result.recoveredHours, weeklyHoursBack: r.result.weeklyHoursBack, verdict: r.result.verdict })} data-cta="send_numbers" data-cta-location="roi">Send these numbers with an enquiry</Link>
          </div>
        </div>
      </section>
      <Block title="How to read this" intro="A rough starting point, not a measurement.">
        <p className="a-prose">Start from a process your team repeats every week. The calculator does not know your business, so the result tells you where to look, not what to expect. A teardown replaces the guess with one agreed number.</p>
      </Block>
    </Page>
  );
}
