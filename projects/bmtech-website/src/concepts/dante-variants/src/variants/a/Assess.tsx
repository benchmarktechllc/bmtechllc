import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { assessmentLabel, solutionBySlug } from "../../content";
import { useAssessment } from "../../shared-ui/useAssessment";
import { Page, pad } from "./ui";

/** /assess: eight questions, one per screen, then the result. State lives in the shared hook (sessionStorage.bmt_assessment). */
export default function Assess() {
  const a = useAssessment();
  const nav = useNavigate();
  const head = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    head.current?.focus();
  }, [a.stepIndex]);

  const rec = a.result.recommended ? solutionBySlug(a.result.recommended) : null;

  return (
    <Page title="Readiness assessment" lede="Eight short questions about one process. You get a fit score and the kind of build we would look at first.">
      <div className="a-assess">
        {a.isResult ? (
          <section aria-labelledby="as-result-title" className="a-result">
            <h2 id="as-result-title" ref={head} tabIndex={-1} className="a-h2">Your result</h2>
            <dl className="a-result-grid">
              <div><dt>Fit score</dt><dd><span className="a-result-num" data-testid="as-score">{a.result.score}</span><span className="a-muted"> out of 100</span></dd></div>
              <div><dt>Where you are</dt><dd data-testid="as-band">{a.result.bandLabel}</dd></div>
              <div><dt>Start with</dt><dd data-testid="as-recommended">{rec?.name ?? "A teardown of one process"}</dd></div>
            </dl>
            <ul className="a-principles">{a.result.meaning.map((m) => <li key={m}>{m}</li>)}</ul>
            {rec ? <p><Link to={`/solutions/${rec.slug}`} className="a-link" data-nav={`/solutions/${rec.slug}`}>See how this build works <span aria-hidden="true">→</span></Link></p> : null}
            <p className="a-note">{assessmentLabel}</p>
            <div className="a-cta-row">
              <button type="button" className="a-btn a-btn-primary" data-testid="as-send" data-cta="send_assessment" data-cta-location="assess_result" onClick={() => nav("/contact?from=assessment")}>Send this to BMTech</button>
              <button type="button" className="a-btn a-btn-ghost" data-testid="as-back" onClick={a.back}>Back</button>
              <button type="button" className="a-btn a-btn-ghost" data-testid="as-restart" onClick={a.restart}>Start again</button>
            </div>
          </section>
        ) : a.question ? (
          <form onSubmit={(e) => { e.preventDefault(); a.next(); }} noValidate>
            <fieldset className="a-q">
              <legend className="a-q-legend">
                <output className="a-q-progress" data-testid="as-progress" aria-live="polite">{a.stepNumber} of {a.totalSteps}</output>
                <span ref={head} tabIndex={-1} className="a-h2 a-q-text">{a.question.text}</span>
              </legend>
              <div className="a-opts" role="radiogroup" aria-label={a.question.text}>
                {a.question.options.map((o) => (
                  <label key={o.n} className="a-opt">
                    <input type="radio" name={a.question!.id} data-testid={`as-${a.question!.id}-opt-${o.n}`} checked={a.selected === o.n} onChange={() => a.select(a.question!.id, o.n)} />
                    <span className="a-ledger-num">{pad(o.n)}</span>
                    <span>{o.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="a-cta-row">
              {a.canBack ? <button type="button" className="a-btn a-btn-ghost" data-testid="as-back" onClick={a.back}>Back</button> : null}
              <button type="submit" className="a-btn a-btn-primary" data-testid="as-next" disabled={!a.canNext}>{a.stepNumber === a.totalSteps ? "See my result" : "Next"}</button>
            </div>
          </form>
        ) : null}
      </div>
    </Page>
  );
}
