import { useAsk, useExtract, useTriage } from "../../../shared-ui";
import { demoLabel } from "../../../content";
import { clean } from "../adapters";

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });

export function ExtractDemo() {
  const x = useExtract();
  const r = x.result;
  const terms = r?.fields.find((f) => f.key === "terms");
  return (
    <div className="c-demo" data-demo="extract">
      <div className="c-demo__col">
        <div className="c-row">
          <button type="button" className="c-btn c-btn--ghost c-sm" data-testid="ext-sample-1" onClick={() => x.pickSample(0)}>Sample invoice: matches PO</button>
          <button type="button" className="c-btn c-btn--ghost c-sm" data-testid="ext-sample-2" onClick={() => x.pickSample(1)}>Sample invoice: mismatch</button>
        </div>
        <label className="c-field">Paste document text
          <textarea className="c-textarea" data-testid="ext-input" value={x.text} onChange={(e) => x.setText(e.target.value)} />
        </label>
        <div className="c-row">
          <button type="button" className="c-btn c-btn--primary c-sm" data-testid="ext-run" onClick={() => x.run()}>Extract fields</button>
          {r && <button type="button" className="c-btn c-btn--ghost c-sm" data-testid="ext-reset" onClick={x.reset}>Reset</button>}
        </div>
      </div>
      <div className="c-demo__col" aria-live="polite">
        {r ? (
          <div className="c-result">
            <dl data-testid="ext-fields">
              {r.fields.map((f) => (
                <div key={f.key} style={{ display: "contents" }}>
                  <dt>{f.label}</dt>
                  <dd data-testid={`ext-field-${f.key}`}>{f.key === "terms" ? (terms?.value ?? "").split(" → ")[0] || f.note : f.value ?? f.note}</dd>
                </div>
              ))}
              <dt>Due</dt>
              <dd data-testid="ext-field-due">{r.dueDate ?? "Not found, flagged for review"}</dd>
            </dl>
            <p className="c-flag" data-testid="ext-check" data-outcome={r.poCheck.status === "matched" ? "matched" : "exception"}>{r.poCheck.message}</p>
          </div>
        ) : <p className="c-note">Pick a sample or paste text. Fields appear here, and anything that does not match goes to a person.</p>}
      </div>
    </div>
  );
}

export function TriageDemo() {
  const t = useTriage();
  const r = t.result;
  return (
    <div className="c-demo">
      <div className="c-demo__col">
        <div className="c-row">
          {t.samples.map((s, i) => (
            <button key={s.id} type="button" className="c-btn c-btn--ghost c-sm" data-testid={`tri-sample-${i + 1}`} onClick={() => t.pickSample(i)}>{s.label}</button>
          ))}
        </div>
        <label className="c-field">Paste a message
          <textarea className="c-textarea" data-testid="tri-input" value={t.text} maxLength={t.maxChars} onChange={(e) => t.setText(e.target.value)} />
        </label>
        <div className="c-row">
          <button type="button" className="c-btn c-btn--primary c-sm" data-testid="tri-classify" onClick={() => t.classify()}>Classify</button>
          {r && <button type="button" className="c-btn c-btn--ghost c-sm" data-testid="tri-reset" onClick={t.reset}>Reset demo</button>}
        </div>
      </div>
      <div className="c-demo__col" aria-live="polite">
        {r ? (
          <div className="c-result">
            <dl>
              <dt>Type</dt><dd data-testid="tri-type">{r.type}</dd>
              <dt>Urgency</dt><dd data-testid="tri-urgency">{r.urgency}</dd>
              <dt>Proposed action</dt><dd data-testid="tri-action">{r.action}</dd>
              <dt>Status</dt><dd data-testid="tri-status">{t.status}</dd>
            </dl>
            {r.needsApproval && !t.decision && (
              <div className="c-row">
                <button type="button" className="c-btn c-btn--primary c-sm" data-testid="tri-approve" onClick={t.approve}>Approve and send (demo)</button>
                <button type="button" className="c-btn c-btn--ghost c-sm" data-testid="tri-reject" onClick={t.reject}>Reject</button>
              </div>
            )}
            {t.audit.length > 0 && (
              <ul className="c-audit" aria-label="Audit log">
                {t.audit.map((a, i) => <li key={i} data-testid="tri-audit-row">{hhmm(a.ts)} · {a.text}</li>)}
              </ul>
            )}
          </div>
        ) : <p className="c-note">Pick a sample or paste a message. The agent proposes an action and waits for a person on anything irreversible.</p>}
      </div>
    </div>
  );
}

export function AskDemo() {
  const a = useAsk();
  const ans = a.answer;
  return (
    <div className="c-demo">
      <div className="c-demo__col">
        <h3 className="c-demo__title">Document Q&amp;A</h3>
        <div className="c-row">
          {a.chips.map((q, i) => (
            <button key={q} type="button" className="c-btn c-btn--ghost c-sm" data-testid={`ask-chip-${i + 1}`} onClick={() => a.pickChip(i)}>{q}</button>
          ))}
        </div>
        <label className="c-field">Your question
          <input className="c-input" data-testid="ask-input" value={a.input} maxLength={a.maxChars} onChange={(e) => a.setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") a.submit(); }} />
        </label>
        <div className="c-row"><button type="button" className="c-btn c-btn--primary c-sm" data-testid="ask-submit" onClick={() => a.submit()}>Get answer</button></div>
      </div>
      <div className="c-demo__col" aria-live="polite">
        {ans ? (
          <div className="c-result">
            <p data-testid="ask-answer">{ans.answer}</p>
            {ans.citations.map((c, i) => (
              <a key={c.anchor} className="c-link" href={`#${c.anchor}`} data-testid={`ask-citation-${i + 1}`} onClick={() => a.openCitation(c.anchor)}>{c.title}</a>
            ))}
          </div>
        ) : <p className="c-note">Pick a question or type your own. If the evidence is thin, it says so.</p>}
      </div>
    </div>
  );
}

export const DemoLabel = () => <p className="c-demo-label">{clean(demoLabel)}</p>;
