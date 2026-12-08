import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAssessment } from "../../../shared-ui";
import { assessmentLabel } from "../../../content";
import { optionOf } from "../../../engines/assessment";
import { useTitle } from "../useTitle";

export default function Assessment() {
  useTitle("AI fit assessment | BMTech");
  const a = useAssessment();
  const navigate = useNavigate();
  useEffect(() => { if (a.isResult) navigate("/assessment/plan", { replace: true }); }, [a.isResult, navigate]);
  const q = a.question;
  if (!q) return <main id="main" className="c-main" />;
  const pct = Math.round((a.stepNumber / a.totalSteps) * 100);

  return (
    <main id="main" className="c-main">
      <div className="c-wrap c-chat">
        <header className="c-chat__head">
          <h1>Get my AI fit assessment</h1>
          <p className="c-muted">{assessmentLabel}</p>
          <div className="c-chat__prog">
            <output data-testid="as-progress" aria-live="polite">{a.stepNumber} of {a.totalSteps}</output>
            <div className="c-bar" role="presentation"><span style={{ width: `${pct}%` }} /></div>
          </div>
        </header>

        <ol className="c-chat__log" aria-label="Your earlier answers">
          {a.questions.slice(0, a.stepIndex).map((pq) => (
            <li key={pq.id} className="c-chat__prev">
              <span className="c-chat__pq">{pq.text}</span>
              <span className="c-chat__pa">{optionOf(pq.id, a.answers[pq.id])?.label}</span>
            </li>
          ))}
        </ol>

        <div key={q.id} className="c-chat__turn">
          <p className="c-bubble c-chat__bubble" id="c-as-q">{q.text}</p>
          <div className="c-chat__opts" role="radiogroup" aria-labelledby="c-as-q">
            {q.options.map((o) => {
              const on = a.selected === o.n;
              return (
                <label key={o.n} className={`c-opt${on ? " is-on" : ""}`}>
                  <input type="radio" name={q.id} data-testid={`as-${q.id}-opt-${o.n}`} checked={on} onChange={() => a.select(q.id, o.n)} />
                  <span>{o.label}</span>
                </label>
              );
            })}
          </div>
          <div className="c-row c-chat__nav">
            {a.canBack && <button type="button" className="c-btn c-btn--ghost" data-testid="as-back" onClick={a.back}>Back</button>}
            <button type="button" className="c-btn c-btn--primary" data-testid="as-next" disabled={!a.canNext} onClick={() => a.next()}>
              {a.stepIndex === a.totalSteps - 1 ? "See my plan" : "Next"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
