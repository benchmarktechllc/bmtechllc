import { useEffect, useRef } from "react";
import { industries } from "../../../content";
import { useIntake, readStoredAssessment, CalEmbed, ReplyLine } from "../../../shared-ui";
import type { IntakeField } from "../../../engines/intake";
import { timelineOptions, teamSizeOptions } from "../../../engines/intake";
import { optionOf } from "../../../engines/assessment";

/** Two-step intake (need, then name + email saves the lead), then the booking embed and an optional "help us prepare" form. `fromAssessment` opens at step 2 with the need prefilled from the stored Q2 answer. */
export function Intake({ fromAssessment = false, asPage = true }: { fromAssessment?: boolean; asPage?: boolean }) {
  const H = asPage ? "h1" : "h2";
  const it = useIntake(fromAssessment ? { source: "assessment" } : {});
  const refs = useRef<Partial<Record<IntakeField, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (it.focusField) refs.current[it.focusField]?.focus();
  }, [it.focusNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prefill step 1 from the Q2 answer ("Most time goes on: ...").
  useEffect(() => {
    if (!fromAssessment) return;
    const q2 = readStoredAssessment()?.answers.q2;
    const label = optionOf("q2", q2)?.label;
    if (label) it.setField("text", `Most time goes on: ${label}`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const err = (f: IntakeField, id?: string) => it.errors[f] ? <span className="c-err" id={`${f}-err`} data-testid={id} role="alert">{it.errors[f]}</span> : null;
  const reg = (f: IntakeField) => (el: HTMLInputElement | HTMLTextAreaElement | null) => { refs.current[f] = el; };
  const stepAttr = it.done ? "done" : String(it.step);

  return (
    <div className="c-intake" data-testid="in-step" data-step={stepAttr}>
      {it.done ? (
        <div className="c-book__card c-card">
          <H className="c-bubble" data-testid="in-success" role="status">Thanks, {it.firstName}. We have your note and will reply by email.</H>
          <ReplyLine className="c-note" />
          <div className="c-sched">
            <h2 className="c-book__q">Pick a time that suits you</h2>
            <CalEmbed className="c-cal" />
          </div>
          <div className="c-prep" data-testid="in-details">
            <h2 className="c-book__q">Help us prepare (optional)</h2>
            {it.detailsSaved ? <p className="c-flag" role="status" data-testid="in-details-saved">Thanks, that helps us prepare.</p> : (
              <>
                <label className="c-field">Timeline
                  <select className="c-input" data-testid="in-details-timeline" value={it.data.timeline} onChange={(e) => it.setField("timeline", e.target.value)}>
                    <option value="">Choose one</option>
                    {timelineOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
                <label className="c-field">Team size
                  <select className="c-input" data-testid="in-details-size" value={it.data.teamSize} onChange={(e) => it.setField("teamSize", e.target.value)}>
                    <option value="">Choose one</option>
                    {teamSizeOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </label>
                <label className="c-field">How did you hear about us?
                  <input className="c-input" data-testid="in-details-source" value={it.data.heardFrom} onChange={(e) => it.setField("heardFrom", e.target.value)} />
                </label>
                <div className="c-row"><button type="button" className="c-btn c-btn--ghost" data-testid="in-details-save" onClick={() => it.saveDetails()}>Save these details</button></div>
              </>
            )}
          </div>
        </div>
      ) : (
        <form className="c-card c-book__card" noValidate onSubmit={(e) => e.preventDefault()}>
          <p className="c-note">Step {it.step} of 2</p>
          {it.errorMessage ? <p className="c-flag" role="alert">{it.errorMessage}</p> : null}
          {it.step === 1 && (
            <>
              <H className="c-book__q">What would you like to take off your team's plate?</H>
              {it.source === "roi" && <p className="c-note" data-testid="in-roi-note">Your hours estimate will be attached</p>}
              <ReplyLine className="c-note" />
              <label className="c-field">Tell us in a sentence or two
                <textarea ref={reg("text")} className="c-textarea c-book__text" data-testid="in-need" value={it.data.text} autoFocus={asPage}
                  aria-invalid={!!it.errors.text} aria-describedby={it.errors.text ? "text-err" : undefined}
                  onChange={(e) => it.setField("text", e.target.value)} onBlur={() => it.blur("text")} />
              </label>
              {err("text")}
              <label className="c-field">Your industry (optional)
                <select className="c-input" data-testid="in-industry" value={it.data.industry} onChange={(e) => it.setField("industry", e.target.value)}>
                  <option value="">Not listed or not sure</option>
                  {industries.map((i) => <option key={i.slug} value={i.slug}>{i.name}</option>)}
                </select>
              </label>
              <div className="c-row"><button type="button" className="c-btn c-btn--primary" data-testid="in-next-1" onClick={() => it.next()}>Continue</button></div>
            </>
          )}
          {it.step === 2 && (
            <>
              <H className="c-book__q">Great. Who should we reply to?</H>
              {it.source === "assessment" && it.hasAssessment && <p className="c-note" data-testid="in-assessment-note">Your assessment will be attached</p>}
              <label className="c-field">Your name
                <input ref={reg("name")} className="c-input" data-testid="in-name" autoComplete="name" value={it.data.name}
                  onChange={(e) => it.setField("name", e.target.value)} onBlur={() => it.blur("name")} />
              </label>
              {err("name")}
              <label className="c-field">Work email
                <input ref={reg("email")} className="c-input" type="email" data-testid="in-email" autoComplete="email" value={it.data.email}
                  aria-invalid={!!it.errors.email} aria-describedby={it.errors.email ? "email-err" : undefined}
                  onChange={(e) => it.setField("email", e.target.value)} onBlur={() => it.blur("email")} />
              </label>
              {err("email", "in-email-error")}
              <label className="c-field">Company (optional)
                <input ref={reg("company")} className="c-input" data-testid="in-company" autoComplete="organization" value={it.data.company}
                  onChange={(e) => it.setField("company", e.target.value)} onBlur={() => it.blur("company")} />
              </label>
              {err("company")}
              <div className="c-row">
                <button type="button" className="c-btn c-btn--ghost" data-testid="in-back-2" onClick={() => it.back()}>Back</button>
                <button type="button" className="c-btn c-btn--primary" data-testid="in-next-2" disabled={it.sending} onClick={() => void it.submit()}>Send</button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
