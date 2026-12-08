import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Example, FaqBlock, Placeholder, ReplyLine, useAssessment, useRoi } from "../../../shared-ui";
import { DataNote } from "../DataNote";
import { industryBySlug, solutionBySlug, assessmentLabel } from "../../../content";
import { bandLabels, bandMeaning } from "../../../engines/assessment";
import { presetFor } from "../adapters";
import { Days } from "../sections/Common";
import { DemoPanel, hasDemo } from "../sections/Industry";
import { Intake } from "../components/Intake";
import { useTitle } from "../useTitle";

/** Hours-only calculator for the plan page (owner decision: no money outputs). */
function PlanHours({ industrySlug }: { industrySlug: string | null }) {
  const ind = industrySlug ? industryBySlug(industrySlug) : undefined;
  const p = ind ? presetFor(ind) : { people: 3, hours: 6, share: 50 };
  const roi = useRoi({ consumePreset: false, initial: { people: p.people, hoursPerWeek: p.hours, automationShare: p.share } });
  return (
    <section className="c-section c-section--warm" aria-labelledby="c-plan-roi-h">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-plan-roi-h">What it could give back</h2>
          <p><Example label="Example">{ind ? `A rough starting point for ${ind.slug === "other" ? "a small team" : ind.name.toLowerCase()}, not a measurement. ` : "A rough starting point, not a measurement. "}Change the numbers to match yours.</Example></p>
        </div>
        <div className="c-roi">
          <div className="c-roi__in">
            <div className="c-roi__fields">
              <label className="c-field">People
                <input className="c-input" type="number" inputMode="decimal" data-testid="roi-people" value={roi.draft.people} onChange={(e) => roi.setField("people", e.target.value)} onBlur={() => roi.normalize("people")} />
              </label>
              <label className="c-field">Hours each, weekly
                <input className="c-input" type="number" inputMode="decimal" data-testid="roi-hours" value={roi.draft.hoursPerWeek} onChange={(e) => roi.setField("hoursPerWeek", e.target.value)} onBlur={() => roi.normalize("hoursPerWeek")} />
              </label>
              <label className="c-field">Share you could automate (%)
                <input className="c-input" type="number" inputMode="decimal" data-testid="roi-share-number" value={roi.draft.automationShare} onChange={(e) => roi.setField("automationShare", e.target.value)} onBlur={() => roi.normalize("automationShare")} />
              </label>
            </div>
            <label className="c-field">How much could be automated?
              <input className="c-range" type="range" min={roi.bounds.automationShare.min} max={roi.bounds.automationShare.max} data-testid="roi-share" step={roi.bounds.automationShare.step} value={roi.values.automationShare} onChange={(e) => roi.setField("automationShare", e.target.value)} />
            </label>
            <p className="c-note">Annual figures use 46 working weeks.</p>
          </div>
          <div className="c-roi__out" aria-live="polite">
            <div className="c-stat"><span className="c-big"><output data-testid="roi-annual-hours">{roi.display.annualHours}</output></span><span>hours a year on this work</span></div>
            <div className="c-stat"><span className="c-big"><output data-testid="roi-recovered-hours">{roi.display.recoveredHours}</output></span><span>hours that could come back each year (a cautious range)</span></div>
            <p className="c-note"><output data-testid="roi-weekly">{roi.display.weeklyHours}</output> hours back each week. <output data-testid="roi-verdict" data-verdict={roi.result.verdict}>{roi.display.verdict}</output></p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Plan() {
  useTitle("Your AI fit plan | BMTech");
  const a = useAssessment();
  const navigate = useNavigate();
  const [sending, setSending] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const intakeRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (sending) intakeRef.current?.scrollIntoView({ block: "start" }); }, [sending]);
  useEffect(() => {
    const prev = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = prev === "manual" ? "auto" : prev; };
  }, []);
  const has = a.isResult;
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("#c-plan-h")?.setAttribute("tabindex", "-1");
    document.querySelector<HTMLElement>("#c-plan-h")?.focus({ preventScroll: true });
  }, [has]);
  const r = a.result;
  const band = r.band;
  const sol = has && r.recommended ? solutionBySlug(r.recommended) : undefined;
  const ind = has && r.industry ? industryBySlug(r.industry) : undefined;
  const score = r.score;
  const C = 2 * Math.PI * 52;

  return (
    <main id="main" className="c-main">
      {!has && (
        <section className="c-section" aria-labelledby="c-plan-h">
          <div className="c-wrap c-plan__copy">
            <h1 id="c-plan-h">Your AI fit plan</h1>
            <p>Answer eight short questions and your score, fit band and first step appear here. You can also try the calculator below.</p>
            <p><Link className="c-btn c-btn--primary" to="/assessment">Start the assessment</Link></p>
          </div>
        </section>
      )}
      {has && (
      <section className="c-section" aria-labelledby="c-plan-h">
        <div className="c-wrap c-plan">
          <div className="c-plan__dial">
            <svg viewBox="0 0 120 120" role="img" aria-label={`Score ${score} out of 100`}>
              <circle cx="60" cy="60" r="52" className="c-dial__track" />
              <circle cx="60" cy="60" r="52" className="c-dial__val" strokeDasharray={`${(score / 100) * C} ${C}`} transform="rotate(-90 60 60)" />
            </svg>
            <div className="c-dial__n"><output className="c-dial__score" data-testid="as-score">{score}</output><span>out of 100</span></div>
          </div>
          <div className="c-plan__copy">
            <h1 id="c-plan-h">Your AI fit plan</h1>
            <p className="c-plan__band"><span className="c-tag">Fit band</span> <output data-testid="as-band">{bandLabels[band]}</output></p>
            <ul className="c-plan__points">{bandMeaning[band].map((t) => <li key={t}>{t}</li>)}</ul>
            <p className="c-note">{assessmentLabel}</p>
          </div>
        </div>
      </section>
      )}

      {sol && (
        <section className="c-section c-section--warm" aria-labelledby="c-plan-first-h">
          <div className="c-wrap">
            <div className="c-section__head">
              <h2 id="c-plan-first-h">Where we would start</h2>
              <p>The first process that looks like the best fit from your answers.</p>
            </div>
            <div className="c-plan__first">
              <div className="c-rec__body">
                <h3 data-testid="as-recommended">{sol.name}</h3>
                <p>{sol.summary}</p>
                <span className="c-rec__proof">Proof: {sol.proof.label} <Placeholder id="PH-16" /></span>
              </div>
              {hasDemo(sol.demo)
                ? <button type="button" className="c-btn c-btn--ghost" aria-expanded={demoOpen} aria-controls="c-plan-demo" onClick={() => setDemoOpen(!demoOpen)}>See it work</button>
                : null}
            </div>
            {demoOpen && hasDemo(sol.demo) && <div className="c-rec__panel" id="c-plan-demo" role="region" aria-label={`${sol.name} demo`}><DemoPanel slug={sol.slug} demo={sol.demo} /></div>}
          </div>
        </section>
      )}

      <PlanHours industrySlug={ind?.slug ?? null} />
      <Days />

      <section className="c-band" aria-labelledby="c-plan-next-h">
        <div className="c-wrap c-band__grid">
          <h2 id="c-plan-next-h" className="c-bubble">Send this to us and pick a time to talk it through.</h2>
          {has && (
            <div className="c-plan__answers c-noprint">
              <FaqBlock ids={["cost"]} className="c-faqb" itemClassName="c-faqb__item" qClassName="c-faqb__q" aClassName="c-faqb__a" />
              <DataNote className="c-note" />
            </div>
          )}
          <div className="c-band__actions">
            {has && !sending && <button type="button" className="c-btn c-btn--primary c-btn--lg" data-testid="c-plan-send" onClick={() => setSending(true)}>Send my plan and pick a time</button>}
            <button type="button" className="c-btn c-btn--ghost c-btn--lg c-noprint" data-testid="c-plan-print" onClick={() => window.print()}>Download plan</button>
            {has && <>
            <button type="button" className="c-link c-linkbtn" data-testid="as-restart" onClick={() => { a.restart(); navigate("/assessment"); }}>Start again</button>
            <button type="button" className="c-link c-linkbtn" data-testid="as-back" onClick={() => { a.back(); navigate("/assessment"); }}>Back to question 8</button>
            </>}
          </div>
          <ReplyLine className="c-note" />
        </div>
      </section>

      {sending && (
        <section className="c-section c-noprint" aria-label="Send your plan" ref={intakeRef}>
          <div className="c-wrap c-book"><Intake fromAssessment asPage={false} /></div>
        </section>
      )}
      <p className="c-wrap c-note c-print-only">Plan from BMTech · <Link to="/book">Book a call</Link></p>
    </main>
  );
}
