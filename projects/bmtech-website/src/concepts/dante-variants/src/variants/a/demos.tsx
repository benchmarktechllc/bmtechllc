import { useId } from "react";
import { Link } from "react-router-dom";
import { demoLabel } from "../../content";
import type { RoiPreset } from "../../content";
import { computeRoi, formatHourRange, formatWhole } from "../../engines/roi";
import { NOT_FOUND } from "../../engines/extract";
import { setPendingRoiPreset } from "../../shared-ui/store";
import { useAsk } from "../../shared-ui/useAsk";
import { useExtract } from "../../shared-ui/useExtract";
import { useMapper } from "../../shared-ui/useMapper";
import { useTriage } from "../../shared-ui/useTriage";
import { pad, buyer } from "./ui";

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });

/** Heading, "what is simulated" note and body shared by every demo. */
function DemoFrame({ id, title, simulated, children }: { id: string; title: string; simulated: string; children: React.ReactNode }) {
  return (
    <div className="a-demo" id={id}>
      <div className="a-demo-head">
        <h3 className="a-h3">{title}</h3>
        <p className="a-note"><strong>What is simulated:</strong> {simulated} {buyer(demoLabel)}.</p>
      </div>
      {children}
    </div>
  );
}

/* Intake and triage */
export function TriageDemo({ id = "triage" }: { id?: string }) {
  const t = useTriage();
  const r = t.result;
  const uid = useId();
  return (
    <DemoFrame id={id} title="Intake and triage" simulated="Rules classify the message and propose an action. Nothing is sent and no model is called.">
      <div className="a-demo-grid">
        <div className="a-demo-in">
          <p className="a-label" id={`${uid}-s`}>Try a sample message</p>
          <div className="a-chips" role="group" aria-labelledby={`${uid}-s`}>
            {t.samples.map((s, i) => (
              <button key={s.id} type="button" className="a-chip" data-testid={`tri-sample-${i + 1}`} onClick={() => t.pickSample(i)} aria-label={`Sample T${i + 1}: ${s.label}`}>
                <span className="a-ledger-num">T{i + 1}</span>{s.label}
              </button>
            ))}
          </div>
          <label className="a-label" htmlFor={`${uid}-i`}>Paste a message</label>
          <textarea id={`${uid}-i`} data-testid="tri-input" className="a-field a-field-light" rows={4} maxLength={t.maxChars} value={t.text} onChange={(e) => t.setText(e.target.value)} />
          <div className="a-cta-row">
            <button type="button" className="a-btn a-btn-primary" data-testid="tri-classify" onClick={() => t.classify()}>Classify</button>
            {r ? <button type="button" className="a-btn a-btn-ghost" data-testid="tri-reset" onClick={t.reset}>Reset demo</button> : null}
          </div>
        </div>
        <div className="a-demo-out" aria-live="polite">
          {r ? (
            <>
              <dl className="a-readout">
                <div><dt>Type</dt><dd data-testid="tri-type">{r.type}</dd></div>
                <div><dt>Urgency</dt><dd data-testid="tri-urgency">{r.urgency}</dd></div>
                <div className="a-readout-wide"><dt>Proposed action</dt><dd data-testid="tri-action">{r.action}</dd></div>
                {r.entities.length ? <div className="a-readout-wide"><dt>Found in the text</dt><dd>{r.entities.map((e) => `${e.kind}: ${e.value}`).join(" · ")}</dd></div> : null}
              </dl>
              <p className="a-note">Confidence {Math.round(r.confidence * 100)}%. {r.approvalReason}.</p>
              <p className="a-status" data-testid="tri-status">{t.status}</p>
              {r.needsApproval && !t.decision ? (
                <div className="a-cta-row">
                  <button type="button" className="a-btn a-btn-primary" data-testid="tri-approve" onClick={t.approve}>Approve and send (demo)</button>
                  <button type="button" className="a-btn a-btn-ghost" data-testid="tri-reject" onClick={t.reject}>Reject</button>
                </div>
              ) : null}
              {t.audit.length ? (
                <div>
                  <h4 className="a-h4">Audit log</h4>
                  <ul className="a-audit">{t.audit.map((a, i) => <li key={i} data-testid="tri-audit-row"><span className="a-ledger-num">{clock(a.ts)}</span> {a.text}</li>)}</ul>
                </div>
              ) : null}
            </>
          ) : <p className="a-mapper-empty">Pick a sample or paste a message, then classify it. A person approves anything that leaves the building.</p>}
        </div>
      </div>
    </DemoFrame>
  );
}

/* Document Q&A */
export function AskDemo({ id = "ask" }: { id?: string }) {
  const a = useAsk();
  const uid = useId();
  const ans = a.answer;
  return (
    <DemoFrame id={id} title="Document Q&A" simulated="Keyword search over this site's own published answers, with citations. It abstains when nothing matches.">
      <div className="a-demo-grid">
        <form className="a-demo-in" onSubmit={(e) => { e.preventDefault(); a.submit(); }}>
          <p className="a-label" id={`${uid}-c`}>Suggested questions</p>
          <div className="a-chips" role="group" aria-labelledby={`${uid}-c`}>
            {a.chips.map((c, i) => (
              <button key={c} type="button" className="a-chip" data-testid={`ask-chip-${i + 1}`} onClick={() => a.pickChip(i)}><span className="a-ledger-num">{pad(i + 1)}</span>{c}</button>
            ))}
          </div>
          <label className="a-label" htmlFor={`${uid}-q`}>Your question</label>
          <input id={`${uid}-q`} data-testid="ask-input" className="a-field a-field-light" maxLength={a.maxChars} value={a.input} onChange={(e) => a.setInput(e.target.value)} />
          <div className="a-cta-row"><button type="submit" className="a-btn a-btn-primary" data-testid="ask-submit">Get answer</button></div>
        </form>
        <div className="a-demo-out" aria-live="polite">
          {ans ? (
            <>
              <p className="a-answer" data-testid="ask-answer" data-abstained={ans.abstained}>{ans.answer}</p>
              {ans.citations.map((c, i) => (
                <div key={c.passageId}>
                  <a href={`#${c.anchor}`} className="a-link" data-testid={`ask-citation-${i + 1}`} onClick={(e) => { e.preventDefault(); a.openCitation(c.anchor); }}>{c.title}</a>
                  <div id={c.anchor} className="a-source"><span className="a-tag">Source · {c.source}</span><span>{c.title}</span></div>
                </div>
              ))}
            </>
          ) : <p className="a-mapper-empty">Choose a suggested question or type your own. Answers come with the section they were taken from.</p>}
        </div>
      </div>
    </DemoFrame>
  );
}

/* Document extraction. Sample-document amounts are fictional and the only dollar figures on the site. */
const CHECK_OUTCOME = { matched: "matched", exception: "exception", review: "exception" } as const;
export function ExtractDemo({ id = "extract" }: { id?: string }) {
  const x = useExtract();
  const uid = useId();
  const r = x.result;
  const val = (key: string) => {
    const f = r?.fields.find((f) => f.key === key);
    if (!f) return "";
    const v = f.value ?? NOT_FOUND;
    return key === "terms" ? v.split(" →")[0] : v;
  };
  return (
    <div data-demo="extract">
      <DemoFrame id={id} title="Document extraction and matching" simulated="Pattern rules read a fictional invoice and check its total against a fictional purchase order. Amounts here are sample data.">
        <div className="a-demo-grid">
          <div className="a-demo-in">
            <p className="a-label" id={`${uid}-s`}>Try a sample invoice</p>
            <div className="a-chips" role="group" aria-labelledby={`${uid}-s`}>
              <button type="button" className="a-chip" data-testid="ext-sample-1" aria-label="Sample invoice: matches PO" onClick={() => x.pickSample(0)}><span className="a-ledger-num">X1</span>Invoice that matches its PO</button>
              <button type="button" className="a-chip" data-testid="ext-sample-2" aria-label="Sample invoice: mismatch" onClick={() => x.pickSample(1)}><span className="a-ledger-num">X2</span>Invoice that does not match</button>
            </div>
            <label className="a-label" htmlFor={`${uid}-t`}>Paste document text</label>
            <textarea id={`${uid}-t`} data-testid="ext-input" className="a-field a-field-light a-mono-field" rows={8} value={x.text} onChange={(e) => x.setText(e.target.value)} />
            <div className="a-cta-row">
              <button type="button" className="a-btn a-btn-primary" data-testid="ext-run" onClick={() => x.run()}>Extract fields</button>
              {r ? <button type="button" className="a-btn a-btn-ghost" data-testid="ext-reset" onClick={x.reset}>Reset</button> : null}
            </div>
          </div>
          <div className="a-demo-out" aria-live="polite">
            {r ? (
              <>
                <dl className="a-readout" data-testid="ext-fields">
                  <div><dt>Vendor</dt><dd data-testid="ext-field-vendor">{val("vendor")}</dd></div>
                  <div><dt>Invoice</dt><dd data-testid="ext-field-invoice">{val("invoice")}</dd></div>
                  <div><dt>Date</dt><dd data-testid="ext-field-date">{val("date")}</dd></div>
                  <div><dt>PO</dt><dd data-testid="ext-field-po">{val("po")}</dd></div>
                  <div><dt>Total</dt><dd data-testid="ext-field-total">{val("total")}</dd></div>
                  <div><dt>Terms</dt><dd data-testid="ext-field-terms">{val("terms")}</dd></div>
                  <div><dt>Due</dt><dd data-testid="ext-field-due">{r.dueDate ?? NOT_FOUND}</dd></div>
                </dl>
                <p className="a-status" data-testid="ext-check" data-outcome={CHECK_OUTCOME[r.poCheck.status]}>{r.poCheck.message}</p>
              </>
            ) : <p className="a-mapper-empty">Choose a sample or paste invoice text. Missing fields are flagged for a person instead of guessed.</p>}
          </div>
        </div>
      </DemoFrame>
    </div>
  );
}

/* Workflow mapper: hours only. */
export function MapperDemo({ id = "mapper" }: { id?: string }) {
  const m = useMapper();
  const roi = m.pattern ? computeRoi({ people: m.pattern.roiPreset.people, hoursPerWeek: m.pattern.roiPreset.hours, automationShare: m.pattern.roiPreset.share }) : null;
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = m.patterns[(i + d + m.patterns.length) % m.patterns.length];
    m.select(next.id);
    document.querySelector<HTMLElement>(`[data-lab-pattern="${next.id}"]`)?.focus();
  };
  const handOff = () => {
    if (!m.pattern) return;
    const p: RoiPreset = { ...m.pattern.roiPreset };
    setPendingRoiPreset(p);
  };
  return (
    <DemoFrame id={id} title="Workflow mapper" simulated="Fixed example patterns, not a measurement of your team. The hours are arithmetic on the example numbers.">
      <div className="a-mapper">
        <div role="radiogroup" aria-label="Process pattern" className="a-patterns">
          {m.patterns.map((p, i) => {
            const checked = m.patternId === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={checked} data-lab-pattern={p.id} tabIndex={checked || (!m.patternId && i === 0) ? 0 : -1}
                className="a-pattern" data-testid={`map-pattern-${i + 1}`} onClick={() => m.select(p.id)} onKeyDown={(e) => onKey(e, i)}>
                <span className="a-ledger-num">{pad(i + 1)}</span>{p.name}
              </button>
            );
          })}
        </div>
        <div className="a-mapper-out" aria-live="polite">
          {m.pattern && roi ? (
            <>
              <h4 className="a-h4">{m.pattern.name}</h4>
              <p className="a-mapper-body">{m.pattern.body}</p>
              <ol className="a-steps">
                {m.steps.map((s) => (
                  <li key={s.label}>
                    <span className="a-step-state">{s.state === "person" ? "Person" : "Agent"}</span>
                    <span data-testid="map-step" data-state={s.state === "person" ? "human" : "automated"}>{s.label}</span>
                  </li>
                ))}
              </ol>
              <dl className="a-roi">
                <div><dt>Hours this work takes each year</dt><dd data-testid="a-map-hours">{formatWhole(roi.annualHours)}</dd></div>
                <div><dt>Hours back each year</dt><dd data-testid="a-map-hours-back">{formatHourRange(roi.recoveredHours)}</dd></div>
              </dl>
              <p className="a-note">Example: {m.pattern.roiPreset.people} people, {m.pattern.roiPreset.hours} hours each per week, {m.pattern.roiPreset.share}% automatable.</p>
            </>
          ) : <p className="a-mapper-empty">Choose a pattern to see its four steps and the hours it takes.</p>}
          <Link to="/roi" className="a-btn a-btn-ghost" data-testid="map-to-roi" onClick={handOff} data-cta="open_calculator" data-cta-location="lab_mapper">Open the full calculator</Link>
        </div>
      </div>
    </DemoFrame>
  );
}
