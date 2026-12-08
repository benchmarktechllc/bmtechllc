import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { useAsk, useExtract, useMapper, useTriage } from "../../shared-ui";
import { NOT_FOUND } from "../../engines/extract";
import { triage, triageSamples, triageStatus } from "../../engines/triage";
import type { DemoId } from "../../content";

const T3 = 2; // New lead sample, shown classified on load

export function SimChips() {
  return (
    <p className="b-chips b-mono" aria-label="Demo status">
      <span className="b-chip">Simulated in your browser</span>
      <span className="b-chip" data-testid="b-demo-chip">Sample data, nothing is sent</span>
    </p>
  );
}

/** Triage agent (D2). Loads with T3 already classified; no event fires until the visitor interacts. */
export function TriagePanel({ preloaded = true }: { preloaded?: boolean }) {
  const t = useTriage();
  const [pre, setPre] = useState(preloaded);
  const pending = useRef<"approve" | "reject" | null>(null);

  const preText = triageSamples[T3].text;
  const preResult = pre ? triage(preText) : null;
  const result = pre ? preResult : t.result;
  const status = pre && preResult ? (preResult.needsApproval ? triageStatus.pending : triageStatus.draft) : t.status;
  const text = pre ? preText : t.text;

  // Approve/Reject before any interaction: load T3 into the hook first, then apply the decision.
  useEffect(() => {
    if (pre || !t.result || !pending.current) return;
    const d = pending.current;
    pending.current = null;
    if (d === "approve") t.approve(); else t.reject();
  }, [pre, t.result]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (d: "approve" | "reject") => {
    if (pre) { pending.current = d; setPre(false); t.pickSample(T3); return; }
    if (d === "approve") t.approve(); else t.reject();
  };

  const decided = t.decision !== null;
  return (
    <div className="b-demo-body" data-demo="triage">
      <div className="b-demo-row" role="group" aria-label="Sample messages">
        {t.samples.map((s, i) => (
          <button key={s.id} type="button" className="b-btn b-btn-sm b-btn-ghost" data-testid={`tri-sample-${i + 1}`} aria-label={`Sample T${i + 1}: ${s.label}`}
            aria-pressed={!pre && t.sampleId === s.id || pre && i === T3} onClick={() => { setPre(false); t.pickSample(i); }}>
            <span className="b-mono">T{i + 1}</span> {s.label}
          </button>
        ))}
      </div>
      <label className="b-field">
        <span className="b-label b-mono">Paste a message</span>
        <textarea data-testid="tri-input" rows={3} value={text} maxLength={t.maxChars} placeholder="Paste an email, form entry or chat message"
          onChange={(e) => { setPre(false); t.setText(e.target.value); }} />
      </label>
      <div className="b-demo-row">
        <button type="button" className="b-btn b-btn-primary b-btn-sm" data-testid="tri-classify"
          onClick={() => { if (pre) { setPre(false); t.pickSample(T3); } else t.classify(); }}>Classify</button>
        {result ? <button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid="tri-reset" onClick={() => { setPre(false); t.reset(); }}>Reset demo</button> : null}
      </div>

      <div className="b-result" aria-live="polite">
        {result ? (
          <>
            <dl className="b-kv">
              <div><dt className="b-mono">Type</dt><dd data-testid="tri-type">{result.type}</dd></div>
              <div><dt className="b-mono">Urgency</dt><dd data-testid="tri-urgency">{result.urgency}</dd></div>
              <div className="b-kv-wide"><dt className="b-mono">Proposed action</dt><dd data-testid="tri-action">{result.action}</dd></div>
            </dl>
            {result.entities.length ? (
              <p className="b-chips b-mono" aria-label="Detected details">
                {result.entities.map((e) => <span key={e.kind + e.value} className="b-chip">{e.kind}: {e.value}</span>)}
              </p>
            ) : null}
            <p className="b-status"><span className="b-mono b-muted">Status</span> <strong data-testid="tri-status">{status}</strong></p>
            {result.needsApproval && !decided ? (
              <div className="b-demo-row">
                <button type="button" className="b-btn b-btn-primary b-btn-sm" data-testid="tri-approve" onClick={() => decide("approve")}>Approve and send (demo)</button>
                <button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid="tri-reject" onClick={() => decide("reject")}>Reject</button>
                <span className="b-mono b-muted b-hint">{result.approvalReason}</span>
              </div>
            ) : null}
          </>
        ) : (
          <p className="b-muted">Pick a sample or paste a message, then Classify.</p>
        )}
        {t.audit.length ? (
          <ol className="b-audit b-mono" aria-label="Audit log">
            {t.audit.map((a, i) => (
              <li key={i} data-testid="tri-audit-row"><time>{new Date(a.ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</time> {a.text}</li>
            ))}
          </ol>
        ) : null}
      </div>
    </div>
  );
}

/** Document Q&A (D1). */
export function AskPanel() {
  const a = useAsk();
  return (
    <div className="b-demo-body" data-demo="ask">
      <div className="b-demo-row" role="group" aria-label="Suggested questions">
        {a.chips.map((c, i) => (
          <button key={c} type="button" className="b-btn b-btn-sm b-btn-ghost" data-testid={`ask-chip-${i + 1}`} onClick={() => a.pickChip(i)}>{c}</button>
        ))}
      </div>
      <form className="b-ask-form" onSubmit={(e) => { e.preventDefault(); a.submit(); }}>
        <label className="b-field b-grow">
          <span className="b-label b-mono">Your question</span>
          <input data-testid="ask-input" type="text" value={a.input} maxLength={a.maxChars} placeholder="Type a question about our process, security or pricing" onChange={(e) => a.setInput(e.target.value)} />
        </label>
        <button type="submit" className="b-btn b-btn-primary b-btn-sm" data-testid="ask-submit">Get answer</button>
      </form>
      <div className="b-result" aria-live="polite">
        {a.answer ? (
          <>
            <p className="b-answer" data-testid="ask-answer">{a.answer.answer}</p>
            {a.answer.abstained ? (
              <p className="b-mono b-muted">I'm not sure. The evidence was too weak to answer, so this would go to a person.</p>
            ) : (
              <ul className="b-cites b-mono" aria-label="Sources">
                {a.answer.citations.map((c, i) => (
                  <li key={c.passageId}>
                    <span className="b-muted">{c.source}</span>{" "}
                    <Link to={`/approach#${c.anchor}`} data-testid={`ask-citation-${i + 1}`} onClick={(e) => { if (a.openCitation(c.anchor)) e.preventDefault(); }}>{c.title}</Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="b-muted">Pick a suggestion or type a question. Answers cite the section they came from, or say they can't find one.</p>
        )}
      </div>
    </div>
  );
}

/** Document extraction (D3). */
export function ExtractPanel() {
  const x = useExtract();
  const r = x.result;
  const val = (k: string) => r?.fields.find((f) => f.key === k);
  const show = (k: string) => {
    const f = val(k);
    if (!f || !f.found || f.value === null) return NOT_FOUND;
    return k === "terms" ? f.value.split(" → ")[0] : f.value;
  };
  const rows: { key: string; label: string; text: string }[] = r
    ? [
        { key: "vendor", label: "Vendor", text: show("vendor") }, { key: "invoice", label: "Invoice", text: show("invoice") },
        { key: "date", label: "Date", text: show("date") }, { key: "po", label: "PO", text: show("po") },
        { key: "total", label: "Total", text: show("total") }, { key: "terms", label: "Terms", text: show("terms") },
        { key: "due", label: "Due", text: r.dueDate ?? NOT_FOUND },
      ]
    : [];
  return (
    <div className="b-demo-body" data-demo="extract">
      <div className="b-demo-row" role="group" aria-label="Sample invoices">
        <button type="button" className="b-btn b-btn-sm b-btn-ghost" data-testid="ext-sample-1" aria-label="Sample invoice: matches PO" onClick={() => x.pickSample(0)}>Invoice that matches its PO</button>
        <button type="button" className="b-btn b-btn-sm b-btn-ghost" data-testid="ext-sample-2" aria-label="Sample invoice: mismatch" onClick={() => x.pickSample(1)}>Invoice that does not match</button>
      </div>
      <label className="b-field">
        <span className="b-label b-mono">Paste document text</span>
        <textarea data-testid="ext-input" rows={5} value={x.text} placeholder="Paste invoice text, or pick a sample" onChange={(e) => x.setText(e.target.value)} />
      </label>
      <div className="b-demo-row">
        <button type="button" className="b-btn b-btn-primary b-btn-sm" data-testid="ext-run" onClick={() => x.run()}>Extract fields</button>
        {r ? <button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid="ext-reset" onClick={x.reset}>Reset</button> : null}
      </div>
      <div className="b-result" aria-live="polite">
        {r ? (
          <>
            <dl className="b-kv" data-testid="ext-fields">
              {rows.map((row) => (
                <div key={row.key}><dt className="b-mono">{row.label}</dt><dd data-testid={`ext-field-${row.key}`}>{row.text}</dd></div>
              ))}
            </dl>
            <p className="b-check" data-testid="ext-check" data-outcome={r.poCheck.status === "matched" ? "matched" : "exception"}>{r.poCheck.message}</p>
          </>
        ) : (
          <p className="b-muted">Pick a sample or paste text, then Extract fields.</p>
        )}
      </div>
    </div>
  );
}

/** Workflow mapper (D4), compact, for the build and handover card. */
export function MapperPanel() {
  const m = useMapper();
  return (
    <div className="b-demo-body" data-demo="mapper">
      <fieldset className="b-demo-row b-fieldset">
        <legend className="b-label b-mono">Which process eats the most time?</legend>
        {m.patterns.map((p, i) => (
          <label key={p.id} className="b-pill">
            <input type="radio" name="b-map" data-testid={`map-pattern-${i + 1}`} checked={m.patternId === p.id} onChange={() => m.select(p.id)} />
            <span>{p.name}</span>
          </label>
        ))}
      </fieldset>
      <div className="b-result" aria-live="polite">
        {m.pattern ? (
          <>
            <p className="b-muted">{m.pattern.body}</p>
            <ol className="b-steps">
              {m.steps.map((s) => (
                <li key={s.label} data-testid="map-step" data-state={s.state === "person" ? "human" : "automated"}>{s.label}</li>
              ))}
            </ol>
            <p className="b-mono b-muted">Steps marked "person" stay with a person.</p>
          </>
        ) : (
          <p className="b-muted">Pick a pattern to see which steps the agent takes and which stay with a person.</p>
        )}
      </div>
    </div>
  );
}

export function DemoFor({ demo }: { demo: DemoId }) {
  switch (demo) {
    case "triage": return <TriagePanel preloaded={false} />;
    case "ask": return <AskPanel />;
    case "extract": return <ExtractPanel />;
    default: return <MapperPanel />;
  }
}

const TABS: { id: "triage" | "ask" | "extract"; label: string; title: string }[] = [
  { id: "triage", label: "Triage", title: "Triage agent" },
  { id: "ask", label: "Document Q&A", title: "Document Q&A" },
  { id: "extract", label: "Extract", title: "Document extraction" },
];

/** Hero demo: tabs above a dot-grid canvas. */
export function HeroDemo() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("triage");
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = TABS[(i + d + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`b-tab-${next.id}`)?.focus();
  };
  const cur = TABS.find((t) => t.id === tab)!;
  return (
    <section className="b-demo" aria-label="Live demo">
      <div className="b-demo-head">
        <div role="tablist" aria-label="Demo" className="b-tablist">
          {TABS.map((t, i) => (
            <button key={t.id} id={`b-tab-${t.id}`} type="button" role="tab" className="b-demotab" data-testid={`b-demo-tab-${t.id}`}
              aria-selected={tab === t.id} aria-controls="b-demo-panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)} onKeyDown={(e) => onKey(e, i)}>
              {t.label}
            </button>
          ))}
        </div>
        <span className="b-mono b-muted b-demo-title">{cur.title}</span>
      </div>
      <div id="b-demo-panel" role="tabpanel" aria-labelledby={`b-tab-${tab}`} className="b-canvas">
        {tab === "triage" ? <TriagePanel /> : tab === "ask" ? <AskPanel /> : <ExtractPanel />}
      </div>
    </section>
  );
}
