import { useState } from "react";
import { Link } from "react-router-dom";
import { Example, useRoi } from "../../../shared-ui";
import { industries } from "../../../content";
import { presetFor } from "../adapters";
import { PageHead } from "../components/PageHead";
import { useTitle } from "../useTitle";

export default function Roi() {
  useTitle("Hours-saved calculator | BMTech");
  const roi = useRoi();
  const [math, setMath] = useState(false);
  const [picked, setPicked] = useState("");
  const r = roi.result;
  return (
    <main id="main" className="c-main">
      <PageHead title="How many hours could this give back?" lede="Enter a rough picture of one repeated process. You get hours, not money: a cautious range for the year and for each week." />
      <section className="c-section" aria-labelledby="c-roi-calc-h">
        <div className="c-wrap">
          <div className="c-section__head">
            <h2 id="c-roi-calc-h">Your numbers</h2>
            <p><Example label="Example">Presets are rough starting points, not measurements. Change them to match your team.</Example></p>
          </div>
          <div className="c-roi">
            <div className="c-roi__in">
              <label className="c-field">Industry preset
                <select className="c-input" data-testid="c-roi-preset" value={picked}
                  onChange={(e) => {
                    setPicked(e.target.value);
                    const ind = industries.find((i) => i.slug === e.target.value);
                    if (ind) roi.applyPreset(presetFor(ind));
                  }}>
                  <option value="">Choose a starting point</option>
                  {industries.map((i) => <option key={i.slug} value={i.slug}>{i.name}</option>)}
                </select>
              </label>
              <div className="c-roi__fields">
                <label className="c-field">People involved
                  <input className="c-input" type="number" inputMode="decimal" data-testid="roi-people" min={roi.bounds.people.min} max={roi.bounds.people.max} value={roi.draft.people} onChange={(e) => roi.setField("people", e.target.value)} onBlur={() => roi.normalize("people")} />
                </label>
                <label className="c-field">Hours a week, each
                  <input className="c-input" type="number" inputMode="decimal" data-testid="roi-hours" min={roi.bounds.hoursPerWeek.min} max={roi.bounds.hoursPerWeek.max} step={roi.bounds.hoursPerWeek.step} value={roi.draft.hoursPerWeek} onChange={(e) => roi.setField("hoursPerWeek", e.target.value)} onBlur={() => roi.normalize("hoursPerWeek")} />
                </label>
              </div>
              <label className="c-field">How much could be automated? <span className="c-muted">{roi.values.automationShare}%</span>
                <input className="c-range" type="range" min={roi.bounds.automationShare.min} max={roi.bounds.automationShare.max} step={roi.bounds.automationShare.step} data-testid="roi-share" value={roi.values.automationShare} onChange={(e) => roi.setField("automationShare", e.target.value)} />
              </label>
              <div className="c-band__actions">
                <button type="button" className="c-btn c-btn--ghost" data-testid="roi-reset" onClick={() => { roi.reset(); setPicked(""); }}>Start over</button>
                <button type="button" className="c-btn c-btn--ghost" data-testid="roi-copy" onClick={() => void roi.copySummary()}>Copy summary</button>
                <span role="status" className="c-note">{roi.copyStatus === "copied" ? "Copied" : roi.copyStatus === "failed" ? "Copy failed. Select the numbers instead." : ""}</span>
              </div>
            </div>
            <div className="c-roi__out" aria-live="polite">
              <div className="c-stat"><span className="c-big"><output data-testid="roi-annual-hours">{roi.display.annualHours}</output></span><span>hours a year on this work</span></div>
              <div className="c-stat"><span className="c-big"><output data-testid="roi-recovered-hours">{roi.display.recoveredHours}</output></span><span>hours that could come back each year (a cautious range)</span></div>
              <p className="c-note"><output data-testid="roi-weekly">{roi.display.weeklyHours}</output> hours back each week.</p>
              <p><strong><output data-testid="roi-verdict" data-verdict={r.verdict}>{roi.display.verdict}</output></strong></p>
            </div>
          </div>
          <div className="c-roi-math">
            <button type="button" className="c-btn c-btn--ghost" data-testid="roi-math" aria-expanded={math} aria-controls="c-roi-math-panel" onClick={() => setMath(!math)}>{math ? "Hide the math" : "Show the math"}</button>
            {math && (
              <div id="c-roi-math-panel" className="c-note">
                <p>Hours a year = people × hours a week × 46 working weeks = {roi.display.annualHours}.</p>
                <p>Hours back = hours a year × share automated, between 60% of that and all of it, so a cautious range: {roi.display.recoveredHours}.</p>
                <p>Weekly hours back is that range spread over 46 weeks: {roi.display.weeklyHours}.</p>
              </div>
            )}
          </div>
          <p style={{ marginTop: "var(--s5)" }}>
            <Link className="c-btn c-btn--primary c-btn--lg" to="/book?from=roi" data-testid="roi-cta">Send these numbers with an enquiry</Link>
          </p>
          <p className="c-note">A planning estimate from your own inputs, not a BMTech quote.</p>
        </div>
      </section>
    </main>
  );
}
