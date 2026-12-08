import { useCallback, useMemo, useState } from "react";
import { track } from "../analytics/track";
import { MAX_TRIAGE_CHARS, triage, triageSamples, triageStatus, type TriageResult } from "../engines/triage";
import { useDemoEvents } from "./useDemoEvents";
import { nowIso } from "./util";

export interface AuditEntry { ts: string; text: string }
export type TriageDecision = "approved" | "rejected" | null;

/**
 * Triage demo. `classify()` (or picking a sample) shows the result; after that, editing the text re-classifies live.
 * Approve/Reject only exist when `result.needsApproval`; both append to `audit` with a timestamp.
 */
export function useTriage() {
  const [text, setTextState] = useState("");
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [decision, setDecision] = useState<TriageDecision>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const events = useDemoEvents("triage");

  const result: TriageResult | null = useMemo(() => (shown && text.trim() ? triage(text) : null), [shown, text]);

  const status = !result ? null : decision === "approved" ? triageStatus.approved : decision === "rejected" ? triageStatus.rejected
    : result.needsApproval ? triageStatus.pending : result.type === "Unclear" ? triageStatus.routed : triageStatus.draft;

  const setText = useCallback((t: string) => {
    events.start(sampleId ?? "custom");
    setTextState(t.slice(0, MAX_TRIAGE_CHARS));
    setSampleId(null);
    setDecision(null);
  }, [events, sampleId]);

  const classify = useCallback((override?: { text: string; sampleId: string | null }) => {
    const t = override?.text ?? text;
    if (!t.trim()) return false;
    events.start(override?.sampleId ?? sampleId ?? "custom");
    setShown(true);
    setDecision(null);
    events.complete("classified");
    return true;
  }, [events, text, sampleId]);

  const pickSample = useCallback((index: number) => {
    const s = triageSamples[index];
    if (!s) return;
    setTextState(s.text);
    setSampleId(s.id);
    classify({ text: s.text, sampleId: s.id });
  }, [classify]);

  const decide = useCallback((d: "approved" | "rejected") => {
    if (!result?.needsApproval || decision) return;
    setDecision(d);
    track("demo_approve", { decision: d === "approved" ? "approve" : "reject" });
    setAudit((a) => [...a, { ts: nowIso(), text: `${d === "approved" ? "Approved" : "Rejected"}: ${result.action}${d === "approved" ? " (not actually sent, demo)" : ""}` }]);
  }, [result, decision]);

  const reset = useCallback(() => {
    setTextState(""); setSampleId(null); setShown(false); setDecision(null); setAudit([]);
  }, []);

  return {
    text, setText, samples: triageSamples, sampleId, pickSample, classify, result, status, decision,
    approve: () => decide("approved"), reject: () => decide("rejected"), audit, reset, maxChars: MAX_TRIAGE_CHARS,
  };
}
