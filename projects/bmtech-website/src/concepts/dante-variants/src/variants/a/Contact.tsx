import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { industries, company } from "../../content";
import { PATH_FAQ_IDS } from "../../content/conversation";
import { timelineOptions, teamSizeOptions } from "../../engines/intake";
import { useIntake } from "../../shared-ui/useIntake";
import { security } from "../../content/security";
import { CalEmbed, FirstConversation, ReplyLine, FaqBlock } from "../../shared-ui";
import { Page } from "./ui";

/** Local adapter: the shared DataNote string is not verbatim from security.ts, so build the note from it here. */
const DATA_NOTE_A = [security.find((x) => x.id === "no-training")!.body, security.find((x) => x.id === "least-access")!.body].join(" ");

/** /contact: two-step intake (shared useIntake); step 2 saves the lead, then the embed and the optional details. */
export default function Contact() {
  const loc = useLocation();
  const [carried] = useState(() => (loc.state as { need?: string } | null)?.need);
  const fromRoi = new URLSearchParams(loc.search).get("from") === "roi";
  const intake = useIntake({ companyRequired: false });
  const { step, data, errors, setField, blur } = intake;
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const seeded = useRef(false);
  const advanced = useRef(false);

  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    if (carried) setField("text", carried);
  }, [carried, setField]);
  // Text carried from the home page: continue straight to step 2 once it is in state.
  useEffect(() => {
    if (carried && !advanced.current && data.text === carried) { advanced.current = true; intake.next(); }
  }, [carried, data.text, intake]);
  useEffect(() => {
    if (step === 1 && !carried) refs.current["text"]?.focus();
    if (step === 2) refs.current["name"]?.focus();
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (intake.focusField) refs.current[intake.focusField]?.focus();
  }, [intake.focusNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  // The error slot keeps its height so a blur-triggered message never moves the buttons under a click.
  const Err = ({ f, id }: { f: "text" | "name" | "email" | "company"; id: string }) => (
    <p id={id} className="a-error a-error-light a-error-slot" role={errors[f] ? "alert" : undefined} data-testid={f === "email" ? "in-email-error" : undefined}>{errors[f] ?? ""}</p>
  );

  return (
    <Page title="Book a teardown" lede={intake.done ? undefined : "Tell us about one process. Two short steps, then pick a time."}>
      <FirstConversation className="a-first" />
      <div className="a-contact" data-testid="in-step" data-step={intake.done ? "done" : String(step)}>
        {intake.done ? (
          <>
            <div className="a-contact-done">
              <p className="a-h3" data-testid="in-success" role="status">Thanks, {intake.firstName}. We have your note.</p>
              <ReplyLine className="a-reply" />
            </div>
            <section className="a-sched" aria-labelledby="time-title">
              <h2 id="time-title" className="a-h2">Pick a time for the teardown</h2>
              <CalEmbed className="a-cal" />
            </section>
            <section className="a-prep" aria-labelledby="prep-title" data-testid="in-details">
              <h2 id="prep-title" className="a-h2">Help us prepare (optional)</h2>
              <form className="a-form" noValidate onSubmit={(e) => e.preventDefault()}>
                <label className="a-label a-label-light" htmlFor="det-timeline">Timeline</label>
                <select id="det-timeline" data-testid="in-details-timeline" className="a-field a-field-light" value={data.timeline} onChange={(e) => setField("timeline", e.target.value)}>
                  <option value="">Optional</option>{timelineOptions.map((o) => <option key={o}>{o}</option>)}
                </select>
                <label className="a-label a-label-light" htmlFor="det-size">Team size</label>
                <select id="det-size" data-testid="in-details-size" className="a-field a-field-light" value={data.teamSize} onChange={(e) => setField("teamSize", e.target.value)}>
                  <option value="">Optional</option>{teamSizeOptions.map((o) => <option key={o}>{o}</option>)}
                </select>
                <label className="a-label a-label-light" htmlFor="det-source">How did you hear about us?</label>
                <input id="det-source" data-testid="in-details-source" className="a-field a-field-light" value={data.heardFrom} onChange={(e) => setField("heardFrom", e.target.value)} />
                <div className="a-cta-row">
                  <button type="button" className="a-btn a-btn-primary" data-testid="in-details-save" onClick={() => intake.saveDetails()}>Save these details</button>
                </div>
                <p className="a-note" role="status" data-testid="in-details-saved" hidden={!intake.detailsSaved}>Thanks, that helps us prepare.</p>
              </form>
            </section>
          </>
        ) : (
          <div className="a-contact-grid">
            <ol className="a-steps-nav" aria-label="Progress">
              {["The process", "About you"].map((t, i) => (
                <li key={t} aria-current={step === i + 1 ? "step" : undefined} className={step === i + 1 ? "is-on" : undefined}><span className="a-ledger-num">{`0${i + 1}`}</span>{t}</li>
              ))}
            </ol>
            <form className="a-form" noValidate onSubmit={(e) => e.preventDefault()}>
              {step === 1 ? (
                <>
                  {fromRoi ? <p className="a-attach" data-testid="in-roi-note">Your hours estimate will be attached</p> : null}
                  <label className="a-label a-label-light" htmlFor="in-need">What's eating your team's time?</label>
                  <textarea id="in-need" data-testid="in-need" rows={4} className="a-field a-field-light" value={data.text} ref={(el) => { refs.current["text"] = el; }}
                    onChange={(e) => setField("text", e.target.value)} onBlur={() => blur("text")} aria-describedby="in-need-err" />
                  <Err f="text" id="in-need-err" />
                  <label className="a-label a-label-light" htmlFor="in-industry">Industry</label>
                  <select id="in-industry" data-testid="in-industry" className="a-field a-field-light" value={data.industry} onChange={(e) => setField("industry", e.target.value)}>
                    <option value="">Choose one</option>
                    {industries.map((i) => <option key={i.slug} value={i.slug}>{i.name}</option>)}
                  </select>
                  <div className="a-cta-row"><button type="button" className="a-btn a-btn-primary" data-testid="in-next-1" onClick={() => intake.next()}>Continue</button></div>
                </>
              ) : null}
              {step === 2 ? (
                <>
                  {intake.hasAssessment && intake.source === "assessment" ? <p className="a-attach" data-testid="in-assessment-note">Your assessment will be attached</p> : null}
                  <label className="a-label a-label-light" htmlFor="in-name">Name</label>
                  <input id="in-name" data-testid="in-name" className="a-field a-field-light" autoComplete="name" value={data.name} ref={(el) => { refs.current["name"] = el; }} onChange={(e) => setField("name", e.target.value)} onBlur={() => blur("name")} aria-describedby="in-name-err" />
                  <Err f="name" id="in-name-err" />
                  <label className="a-label a-label-light" htmlFor="in-email">Work email</label>
                  <input id="in-email" data-testid="in-email" type="email" className="a-field a-field-light" autoComplete="email" value={data.email} ref={(el) => { refs.current["email"] = el; }} onChange={(e) => setField("email", e.target.value)} onBlur={() => blur("email")} aria-describedby="in-email-err" />
                  <Err f="email" id="in-email-err" />
                  <label className="a-label a-label-light" htmlFor="in-company">Company (optional)</label>
                  <input id="in-company" data-testid="in-company" className="a-field a-field-light" autoComplete="organization" value={data.company} ref={(el) => { refs.current["company"] = el; }} onChange={(e) => setField("company", e.target.value)} onBlur={() => blur("company")} aria-describedby="in-company-err" />
                  <Err f="company" id="in-company-err" />
                  <div className="a-cta-row">
                    <button type="button" className="a-btn a-btn-ghost" data-testid="in-back-2" onClick={intake.back}>Back</button>
                    <button type="button" className="a-btn a-btn-primary" data-testid="in-next-2" onClick={() => void intake.submit()} disabled={intake.sending}>Save and pick a time</button>
                  </div>
                  {intake.errorMessage ? <p role="alert" className="a-error a-error-light">{intake.errorMessage}</p> : null}
                </>
              ) : null}
            </form>
            <aside className="a-contact-side" aria-label="What happens next">
              <h2 className="a-h4">What happens next</h2>
              <p>A person at {company.name} reads your note and replies by email. The teardown is a working session with whoever runs the process, and you keep the written write-up either way.</p>
              <ReplyLine className="a-reply" />
            </aside>
          </div>
        )}
      </div>
      <FaqBlock ids={PATH_FAQ_IDS} heading="Before you book" className="a-faqblock" />
      <p className="bmt-data a-note" data-testid="data-note">{DATA_NOTE_A}</p>
    </Page>
  );
}
