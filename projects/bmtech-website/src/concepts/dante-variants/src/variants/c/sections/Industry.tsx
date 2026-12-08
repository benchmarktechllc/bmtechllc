import { useState } from "react";
import { Link } from "react-router-dom";
import { Example, Placeholder, useRoi } from "../../../shared-ui";
import { solutionBySlug, type Industry } from "../../../content";
import { track } from "../../../analytics";
import { clean, wording, presetFor, sinkSolution, teamNoun } from "../adapters";
import { AskDemo, DemoLabel, ExtractDemo, TriageDemo } from "../demos/Demos";

export function TimeSinks({ industry }: { industry: Industry }) {
  return (
    <section className="c-section c-section--warm" aria-labelledby="c-sinks-h">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-sinks-h">Where time usually goes in {wording(industry).sinksIn}</h2>
          <p><Example>Common patterns we see, not client facts.</Example></p>
        </div>
        <ol className="c-sinks">
          {industry.timeSinks.map((t, i) => {
            const sol = sinkSolution(industry, i);
            return (
              <li key={t} style={{ display: "contents" }}>
                <Link to={`/solutions/${sol.slug}`} className="c-sink" data-testid={`c-sink-${i + 1}`} data-nav={`solutions/${sol.slug}`}>
                  <span className="c-sink__n" aria-hidden="true">{i + 1}</span>
                  <span className="c-sink__t">{t}</span>
                  <span className="c-sink__go">See {sol.name} →</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function hasDemo(demo: string | null): boolean {
  return demo === "extract" || demo === "triage" || demo === "ask";
}

export function DemoPanel({ slug, demo }: { slug: string; demo: string | null }) {
  if (demo === "extract") return <><DemoLabel /><ExtractDemo /></>;
  if (demo === "triage") return <><DemoLabel /><TriageDemo /></>;
  if (demo === "ask") return <><DemoLabel /><AskDemo /></>;
  return null;
}

export function Recommended({ industry }: { industry: Industry }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="c-section" aria-labelledby="c-recs-h">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-recs-h">What we would build first</h2>
          <p>Agents for the work above. Open one to try it on a made-up example, right here.</p>
        </div>
        <ul className="c-recs">
          {industry.recommendedSolutions.map((slug, i) => {
            const s = solutionBySlug(slug)!;
            const isOpen = open === slug;
            const pid = `c-demo-${slug}`;
            return (
              <li key={slug} className="c-rec" data-testid="c-rec-card" data-slug={slug}>
                <div className="c-rec__row">
                  <span className="c-rec__n" aria-hidden="true">{i + 1}</span>
                  <div className="c-rec__body">
                    <h3>{s.name}</h3>
                    <p>{s.summary}</p>
                    <span className="c-rec__proof">Proof: {s.proof.label} <Placeholder id="PH-16" /></span>
                  </div>
                  {hasDemo(s.demo)
                    ? <button type="button" className="c-btn c-btn--ghost" data-testid={`c-see-${i + 1}`} aria-expanded={isOpen} aria-controls={pid} onClick={() => setOpen(isOpen ? null : slug)}>See it work</button>
                    : null}
                </div>
                {isOpen && hasDemo(s.demo) && <div className="c-rec__panel" id={pid} role="region" aria-label={`${s.name} demo`}><DemoPanel slug={slug} demo={s.demo} /></div>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

const field = (label: string, testid: string, value: string, set: (v: string) => void, blur: () => void, prefix?: string) => (
  <label className="c-field" key={testid}>{label}
    <span className="c-money">{prefix && <span aria-hidden="true">{prefix}</span>}
      <input className="c-input" type="number" inputMode="decimal" data-testid={testid} value={value} onChange={(e) => set(e.target.value)} onBlur={blur} />
    </span>
  </label>
);

export function RoiCard({ industry }: { industry: Industry }) {
  const p = presetFor(industry);
  const roi = useRoi({ consumePreset: false, initial: { people: p.people, hoursPerWeek: p.hours, automationShare: p.share } });
  const noun = teamNoun[industry.slug];
  return (
    <section className="c-section c-section--warm" aria-labelledby="c-roi-h">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-roi-h">A {noun ? `${noun} ` : ""}team like this…</h2>
          <p><Example label="Example">A rough starting point, not a measurement. Change the numbers to match yours.</Example></p>
        </div>
        <div className="c-roi">
          <div className="c-roi__in">
            <div className="c-roi__fields">
              {field("People", "c-roi-people", roi.draft.people, (v) => roi.setField("people", v), () => roi.normalize("people"))}
              {field("Hours each, weekly", "c-roi-hours", roi.draft.hoursPerWeek, (v) => roi.setField("hoursPerWeek", v), () => roi.normalize("hoursPerWeek"))}
            </div>
            <p className="c-note">Assumes {p.share}% of this work could be automated. Annual figures use 46 working weeks.</p>
            <Link className="c-link" to={`/roi?preset=${industry.slug}`}>Open the full calculator</Link>
          </div>
          <div className="c-roi__out" aria-live="polite">
            <div className="c-stat"><span className="c-big" data-testid="c-roi-annual-hours">{roi.display.annualHours}</span><span>hours spent on this work each year</span></div>
            <div className="c-stat"><span className="c-big" data-testid="c-roi-recovered-hours">{roi.display.recoveredHours}</span><span>hours that could come back each year (a cautious range)</span></div>
            <p className="c-note">About {roi.display.weeklyHours} hours back each week. {roi.display.verdict}.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ExampleBuild({ industry }: { industry: Industry }) {
  const s = solutionBySlug(industry.recommendedSolutions[0])!;
  return (
    <section className="c-section" aria-labelledby="c-ex-h">
      <div className="c-wrap c-build">
        <div className="c-build__main">
          <h2 id="c-ex-h">{s.proof.label} <Placeholder id="PH-16" /></h2>
          <p>Project details will be added once they are approved.</p>
        </div>
      </div>
    </section>
  );
}
