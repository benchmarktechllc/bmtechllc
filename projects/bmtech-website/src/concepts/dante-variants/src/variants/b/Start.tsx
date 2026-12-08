import { useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { industries, solutions } from "../../content";
import { timelineOptions, teamSizeOptions, type IntakeField } from "../../engines/intake";
import { CalEmbed, DataNote, FaqBlock, FirstConversation, ReplyLine, useIntake } from "../../shared-ui";
import { PATH_FAQ_IDS } from "../../content/conversation";
import { useAssessmentB as useAssessment } from "./useAssessmentB";
import { DemoFor, SimChips } from "./Demos";
import { useTitle } from "./Stub";

function Wizard({ path }: { path: readonly Stage[] }) {
  const f = useIntake();
  const refs = useRef<Partial<Record<IntakeField, HTMLElement | null>>>({});
  useEffect(() => {
    if (f.focusField) refs.current[f.focusField]?.focus();
  }, [f.focusNonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const reg = (k: IntakeField) => (el: HTMLElement | null) => { refs.current[k] = el; };
  const err = (k: IntakeField) => (f.errors[k] ? <p className="b-error" id={`err-${k}`} role="alert" data-testid={k === "email" ? "in-email-error" : undefined}>{f.errors[k]}</p> : null);
  const bad = (k: IntakeField) => ({ "aria-invalid": f.errors[k] ? true : undefined, "aria-describedby": f.errors[k] ? `err-${k}` : undefined });

  if (f.done) {
    return (
      <div className="b-intake" data-testid="in-step" data-step="done">
        <Progress labels={path} current={path.length} />
        <div className="b-panel b-form b-status" role="status"><p data-testid="in-success">Thanks, {f.firstName}. We have your request.</p> <ReplyLine className="b-inline-reply" /></div>
        <section className="b-panel b-form" aria-labelledby="b-sched">
          <h2 id="b-sched" className="b-h4">Pick a time for a call</h2>
          <CalEmbed className="b-cal" />
        </section>
        <section className="b-panel b-form" aria-labelledby="b-prep" data-testid="in-details">
          <h2 id="b-prep" className="b-h4">Help us prepare (optional)</h2>
          <div className="b-field">
            <label className="b-label" htmlFor="in-details-timeline">Timeline</label>
            <select id="in-details-timeline" data-testid="in-details-timeline" value={f.data.timeline} onChange={(e) => f.setField("timeline", e.target.value)}>
              <option value="">Not sure</option>
              {timelineOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="b-field">
            <label className="b-label" htmlFor="in-details-size">Team size</label>
            <select id="in-details-size" data-testid="in-details-size" value={f.data.teamSize} onChange={(e) => f.setField("teamSize", e.target.value)}>
              <option value="">Not sure</option>
              {teamSizeOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          </div>
          <div className="b-field">
            <label className="b-label" htmlFor="in-details-source">How did you hear about us?</label>
            <input id="in-details-source" type="text" data-testid="in-details-source" value={f.data.heardFrom} onChange={(e) => f.setField("heardFrom", e.target.value)} />
          </div>
          <p><button type="button" className="b-btn" data-testid="in-details-save" onClick={() => f.saveDetails()}>Save these details</button></p>
          {f.detailsSaved ? <p className="b-status" role="status" data-testid="in-details-saved">Thanks, saved.</p> : null}
        </section>
      </div>
    );
  }
  return (
    <>
    <Progress labels={path} current={path.length - 2} />
    <form className="b-intake b-panel b-form" data-testid="in-step" data-step={f.step} noValidate onSubmit={(e) => { e.preventDefault(); if (f.step === 2) void f.submit(); else f.next(); }}>
      <p className="b-mono b-muted">Step {f.step} of 2</p>
      {f.step === 1 && f.source === "roi" ? <p className="b-chip" data-testid="in-roi-note">Your hours estimate will be attached</p> : null}
      {f.step === 2 && f.source === "assessment" && f.hasAssessment ? <p className="b-chip" data-testid="in-assessment-note">Your assessment will be attached</p> : null}
      {f.step === 1 ? (
        <>
          <div className="b-field">
            <label className="b-label" htmlFor="in-need">What would you like to automate?</label>
            <textarea id="in-need" data-testid="in-need" rows={4} value={f.data.text} ref={reg("text") as never} onChange={(e) => f.setField("text", e.target.value)} onBlur={() => f.blur("text")} {...bad("text")} />
            {err("text")}
          </div>
          <div className="b-field">
            <label className="b-label" htmlFor="in-industry">Industry</label>
            <select id="in-industry" data-testid="in-industry" value={f.data.industry} onChange={(e) => f.setField("industry", e.target.value)}>
              <option value="">Choose one (optional)</option>
              {industries.map((i) => <option key={i.slug} value={i.slug}>{i.name}</option>)}
            </select>
          </div>
          <p><button type="button" className="b-btn b-btn-primary" data-testid="in-next-1" onClick={() => f.next()}>Continue</button></p>
          <ReplyLine className="b-reply" />
        </>
      ) : null}
      {f.step === 2 ? (
        <>
          <div className="b-field">
            <label className="b-label" htmlFor="in-name">Name</label>
            <input id="in-name" type="text" autoComplete="name" data-testid="in-name" value={f.data.name} ref={reg("name") as never} onChange={(e) => f.setField("name", e.target.value)} onBlur={() => f.blur("name")} {...bad("name")} />
            {err("name")}
          </div>
          <div className="b-field">
            <label className="b-label" htmlFor="in-email">Work email</label>
            <input id="in-email" type="email" autoComplete="email" data-testid="in-email" value={f.data.email} ref={reg("email") as never} onChange={(e) => f.setField("email", e.target.value)} onBlur={() => f.blur("email")} {...bad("email")} />
            {err("email")}
          </div>
          <div className="b-field">
            <label className="b-label" htmlFor="in-company">Company (optional)</label>
            <input id="in-company" type="text" autoComplete="organization" data-testid="in-company" value={f.data.company} ref={reg("company") as never} onChange={(e) => f.setField("company", e.target.value)} onBlur={() => f.blur("company")} {...bad("company")} />
            {err("company")}
          </div>
          {f.errorMessage ? <p className="b-error" role="alert">{f.errorMessage}</p> : null}
          <p className="b-demo-row">
            <button type="button" className="b-btn" data-testid="in-back-2" onClick={() => f.back()}>Back</button>
            <button type="button" className="b-btn b-btn-primary" data-testid="in-next-2" disabled={f.sending} onClick={() => void f.submit()}>Send request</button>
          </p>
        </>
      ) : null}
    </form>
    {f.hasAssessment ? <p><Link to="/start?path=fit" className="b-btn b-btn-ghost b-btn-sm" data-testid="b-start-result">Back to my result</Link></p> : null}
    </>
  );
}

type Stage = "Assessment" | "Result" | "Request" | "Schedule";
const QUIZ_PATH: readonly Stage[] = ["Assessment", "Result", "Request", "Schedule"];
const REQUEST_PATH: readonly Stage[] = ["Request", "Schedule"];

function Progress({ labels, current }: { labels: readonly Stage[]; current: number }) {
  return (
    <ol className="b-stages b-mono" aria-label="Progress">
      {labels.map((l, i) => (
        <li key={l} className="b-stage" data-testid="b-stage" data-state={i < current ? "done" : i === current ? "current" : "todo"} aria-current={i === current ? "step" : undefined}>
          <span className="b-stage-n">{i + 1}</span> {l}
        </li>
      ))}
    </ol>
  );
}

function Assessment() {
  const a = useAssessment();
  const nav = useNavigate();
  const q = a.question;
  const rec = a.result.recommended ? solutions.find((s) => s.slug === a.result.recommended) : undefined;
  if (a.isResult) {
    return (
      <>
        <Progress labels={QUIZ_PATH} current={1} />
        <section className="b-panel b-form b-result-card" aria-labelledby="b-res">
          <h2 id="b-res" className="b-h4">Your fit result</h2>
          <dl className="b-kv">
            <div><dt className="b-mono">Score out of 100</dt><dd className="b-score" data-testid="as-score">{a.result.score}</dd></div>
            <div><dt className="b-mono">Band</dt><dd data-testid="as-band">{a.result.bandLabel}</dd></div>
            <div className="b-kv-wide"><dt className="b-mono">Recommended starting point</dt><dd data-testid="as-recommended">{rec?.name ?? "A teardown of one process"}</dd></div>
          </dl>
          <ul className="b-meaning">{a.result.meaning.map((m) => <li key={m} className="b-muted">{m}</li>)}</ul>
          {a.result.recommendedVariantNote ? <p className="b-mono b-muted">{a.result.recommendedVariantNote}</p> : null}
          <div className="b-demo-row">
            <button type="button" className="b-btn b-btn-primary" data-testid="as-send" data-cta="send_assessment" data-cta-location="result" onClick={() => nav("/start?from=assessment")}>Send this with my request</button>
            <button type="button" className="b-btn" data-testid="as-back" onClick={a.back}>Back</button>
            <button type="button" className="b-btn b-btn-ghost" data-testid="as-restart" onClick={a.restart}>Start over</button>
          </div>
        </section>
        {rec?.demo ? (
          <section className="b-panel b-form" aria-labelledby="b-res-demo">
            <h2 id="b-res-demo" className="b-h4">Try it: {rec.name}</h2>
            <SimChips />
            <div className="b-canvas b-canvas-drawer"><DemoFor demo={rec.demo} /></div>
          </section>
        ) : null}
      </>
    );
  }
  if (!q) return null;
  const label = `b-q-${q.id}`;
  return (
    <>
      <Progress labels={QUIZ_PATH} current={0} />
      <form className="b-panel b-form" onSubmit={(e) => { e.preventDefault(); a.next(); }}>
        <p className="b-mono b-muted"><output data-testid="as-progress">Question {a.stepNumber} of {a.totalSteps}</output></p>
        <h2 id={label} className="b-h3">{q.text}</h2>
        <div className="b-options" role="radiogroup" aria-labelledby={label}>
          {q.options.map((o) => (
            <button key={o.n} type="button" role="radio" className="b-option" data-testid={`as-${q.id}-opt-${o.n}`} aria-checked={a.selected === o.n} onClick={() => a.select(q.id, o.n)}>
              <span className="b-option-dot" aria-hidden="true" />{o.label}
            </button>
          ))}
        </div>
        <div className="b-demo-row">
          {a.canBack ? <button type="button" className="b-btn" data-testid="as-back" onClick={a.back}>Back</button> : null}
          <button type="submit" className="b-btn b-btn-primary" data-testid="as-next" disabled={!a.canNext}>{a.stepNumber === a.totalSteps ? "See my result" : "Next"}</button>
        </div>
      </form>
    </>
  );
}

export default function Start() {
  useTitle("Start | BMTech");
  const [q] = useSearchParams();
  const fromQuiz = q.get("from") === "assessment";
  const wizard = ["assessment", "roi", "demo"].includes(q.get("from") ?? "") || q.get("skip") === "assessment";
  const quiz = !wizard && q.get("path") === "fit";
  const chosen = wizard || quiz;
  return (
    <main id="main" className="b-main">
      <div className="b-wrap b-start">
        <h1 className="b-h2">{wizard ? "Tell us about one process" : quiz ? "Check fit first" : "Where would you like to start?"}</h1>
        <p className="b-lede">{wizard ? "Describe it in a few words. Two short steps, then pick a time." : quiz ? "Eight quick questions give you a fit score and a recommended starting point." : "Check whether a process is worth automating, or tell us about one right away. Either takes a couple of minutes."}</p>
        <div className="b-choice" role="group" aria-label="How would you like to start?">
          <Link to="/start?path=fit" className="b-choice-card" data-testid="b-start-choice-fit">
            <span className="b-h4">Check fit first (2 min)</span>
            <span className="b-muted">Eight quick questions give you a fit score and a recommended starting point.</span>
          </Link>
          <Link to="/start?skip=assessment" className="b-choice-card" data-testid="b-start-choice-request">
            <span className="b-h4">Tell us about a process</span>
            <span className="b-muted">Skip the questions and go straight to your request.</span>
          </Link>
        </div>
        {wizard ? (
          <>
            <FirstConversation />
            <Wizard path={fromQuiz ? QUIZ_PATH : REQUEST_PATH} />
            <FaqBlock ids={PATH_FAQ_IDS} heading="Before you send" headingTag="h2" className="b-faq" />
            <DataNote className="b-data" />
          </>
        ) : chosen ? (
          <Assessment />
        ) : null}
      </div>
    </main>
  );
}
