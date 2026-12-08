export type TriageType = "Incident" | "Billing / admin" | "New lead" | "Support" | "Unclear";
export type Urgency = "High" | "Normal" | "Medium" | "Low";
export interface Entity { kind: "amount" | "date" | "invoice" | "area" | "month"; value: string }
export interface TriageResult {
  type: TriageType;
  urgency: Urgency;
  confidence: number;
  entities: Entity[];
  action: string;
  needsApproval: boolean;
  approvalReason: string;
}

export const MAX_TRIAGE_CHARS = 2000;

export const triageSamples = [
  { id: "incident", label: "Crane inspection failed", text: "URGENT: crane inspection failed at the Elm St site, work stopped" },
  { id: "billing", label: "Resend the W-9", text: "Can you resend the W-9 for invoice 1043?" },
  { id: "new-lead", label: "Office fit-out quote", text: "We'd like a quote for a 3,000 sq ft office fit-out in March" },
  { id: "support", label: "Reset my password", text: "How do I reset my portal password?" },
] as const;

const RULES: { type: Exclude<TriageType, "Unclear">; re: RegExp[] }[] = [
  { type: "Incident", re: [/\burgent\b/i, /\bfailed\b/i, /\binjur(?:y|ies|ed)\b/i, /\bstopped\b/i, /\bleak(?:s|ing)?\b/i, /\boutage\b/i] },
  { type: "Billing / admin", re: [/\binvoices?\b/i, /\bw-?9\b/i, /\bpayments?\b/i, /\breceipts?\b/i] },
  { type: "New lead", re: [/\bquotes?\b/i, /\bbids?\b/i, /\bproposals?\b/i, /\bestimates?\b/i, /\bpricing\b/i] },
  { type: "Support", re: [/\bpasswords?\b/i, /\blogin\b/i, /\blog in\b/i, /\breset\b/i, /\baccess\b/i] },
];

const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";

export function extractEntities(text: string): Entity[] {
  const out: Entity[] = [];
  const seen = new Set<string>();
  const add = (kind: Entity["kind"], value: string) => {
    const k = `${kind}:${value.toLowerCase()}`;
    if (!seen.has(k)) { seen.add(k); out.push({ kind, value }); }
  };
  for (const m of text.matchAll(/[$£€]\s?\d[\d,]*(?:\.\d+)?/g)) add("amount", m[0].replace(/\s/g, ""));
  for (const m of text.matchAll(/\b(?:INV-?\d+|invoice\s*#?\s*(\d+))\b/gi)) add("invoice", m[1] ? `#${m[1]}` : m[0].toUpperCase());
  for (const m of text.matchAll(/\b\d{1,3}(?:,\d{3})*\s*(?:sq\.?\s*ft|square feet|sqft)\b/gi)) add("area", m[0]);
  for (const m of text.matchAll(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?:,\s*\d{4})?\b/gi)) add("date", m[0]);
  for (const m of text.matchAll(new RegExp(`\\b(?:${MONTHS})\\b`, "gi"))) {
    // A month that is already part of a date is not repeated as a month.
    if (!out.some((e) => e.kind === "date" && e.value.toLowerCase().startsWith(m[0].slice(0, 3).toLowerCase()))) add("month", m[0]);
  }
  return out;
}

export function triage(input: string): TriageResult {
  const text = input.slice(0, MAX_TRIAGE_CHARS);
  const hits = RULES.map((r) => ({ type: r.type, n: r.re.filter((re) => re.test(text)).length }));
  const best = hits.reduce((a, b) => (b.n > a.n ? b : a), { type: "Unclear" as TriageType, n: 0 });
  const confidence = best.n === 0 ? 0.2 : Math.min(0.95, 0.6 + 0.15 * (best.n - 1));
  const entities = extractEntities(text);
  if (best.n === 0 || confidence < 0.5) {
    return { type: "Unclear", urgency: "Low", confidence, entities, action: "Route to a person, low confidence", needsApproval: false, approvalReason: "Routed to a person, nothing to approve" };
  }
  switch (best.type) {
    case "Incident":
      return { type: "Incident", urgency: "High", confidence, entities, action: "Notify site lead and open incident", needsApproval: true, approvalReason: "Notifies people and opens a record" };
    case "Billing / admin": {
      const w9 = /\bw-?9\b/i.test(text);
      return { type: "Billing / admin", urgency: "Normal", confidence, entities, action: w9 ? "Draft reply with W-9 attached" : "Draft reply with the requested billing document", needsApproval: true, approvalReason: "Outbound email" };
    }
    case "New lead":
      return { type: "New lead", urgency: "Medium", confidence, entities, action: "Create lead record and draft reply proposing a call", needsApproval: true, approvalReason: "Creates a record and sends an outbound reply" };
    default: {
      const reset = /\b(?:reset|password)\b/i.test(text);
      return { type: "Support", urgency: "Low", confidence, entities, action: reset ? 'Draft reply from help article "Reset your password"' : "Draft reply from the closest help article", needsApproval: false, approvalReason: "Draft only, nothing is sent" };
    }
  }
}

export const triageStatus = {
  pending: "Awaiting approval",
  approved: "Approved, not actually sent (demo)",
  rejected: "Rejected, nothing sent (demo)",
  draft: "Draft only, no approval needed",
  routed: "Routed to a person",
} as const;
