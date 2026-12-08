// Document extraction demo: deterministic regex rules over pasted or sample invoice text.
export type FieldKey = "vendor" | "invoice" | "date" | "po" | "total" | "terms";
export interface ExtractedField {
  key: FieldKey;
  label: string;
  value: string | null;
  found: boolean;
  /** Character range of the value in the source text, for highlighting. */
  start: number;
  end: number;
  /** 0..5, a stable colour slot per field. */
  color: number;
  note?: string;
}
export type PoStatus = "matched" | "exception" | "review";
export interface PoCheck { status: PoStatus; poTotal: number | null; message: string; delta: number | null }
export interface ExtractResult {
  fields: ExtractedField[];
  dueDate: string | null;
  poCheck: PoCheck;
  outcome: "matched" | "exception";
  total: number | null;
}

export const NOT_FOUND = "Not found, flagged for review";

/** Fictional PO register for the demo. */
export const poRegister: Record<string, number> = { "PO-7781": 4812.5 };

const invoiceBody = (total: string) => `Example Supply Co.
Unit 4, Sample Industrial Park, Example City
INVOICE
Invoice number: INV-20417
Invoice date: 2026-11-18
PO number: PO-7781

Item                         Qty    Amount (USD)
Steel brackets, 40 mm        200     2,400.00
Anchor bolts, boxed          50      1,150.50
Delivery                     1       1,262.00

Total due: ${total}
Payment terms: Net 30

This is a fictional sample invoice for a demo.`;

export const extractSamples = [
  { id: "matches-po", label: "Invoice that matches its PO", text: invoiceBody("4,812.50") },
  { id: "mismatch", label: "Invoice that does not match", text: invoiceBody("5,025.00") },
] as const;

export const money = (n: number): string =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function find(text: string, re: RegExp): { value: string; start: number; end: number } | null {
  const m = re.exec(text);
  if (!m || m[1] === undefined) return null;
  const start = m.index + m[0].lastIndexOf(m[1]);
  return { value: m[1].trim(), start, end: start + m[1].trim().length };
}

export function extract(text: string): ExtractResult {
  const firstLine = text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  const vendorLabelled = find(text, /(?:vendor|from|supplier)\s*[:\-]\s*([^\n]+)/i);
  let vendor = vendorLabelled;
  if (!vendor && /\b(?:Co\.|Inc\.?|L{2}C|Ltd\.?|Corp\.?|Company)\s*$/i.test(firstLine)) {
    const start = text.indexOf(firstLine);
    vendor = { value: firstLine, start, end: start + firstLine.length };
  }
  const invoice = find(text, /\b(INV-?\d+)\b/i) ?? find(text, /invoice\s*(?:number|no\.?|#)\s*[:\-]?\s*([A-Z0-9-]+)/i);
  const date = find(text, /(?:invoice\s*)?date\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})/i) ?? find(text, /\b(\d{4}-\d{2}-\d{2})\b/);
  const po = find(text, /\b(PO-?\d+)\b/i);
  const total =
    find(text, /(?:total(?:\s*due)?|amount\s*due|balance\s*due)\s*[:\-]?\s*\$?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  const terms = find(text, /(?:payment\s*)?terms\s*[:\-]?\s*(Net\s*\d+)/i);

  const mk = (key: FieldKey, label: string, hit: { value: string; start: number; end: number } | null, color: number, fmt?: (v: string) => string): ExtractedField =>
    hit
      ? { key, label, value: fmt ? fmt(hit.value) : hit.value, found: true, start: hit.start, end: hit.end, color }
      : { key, label, value: null, found: false, start: -1, end: -1, color, note: NOT_FOUND };

  const totalNum = total ? Number(total.value.replace(/,/g, "")) : null;
  const netDays = terms ? Number(terms.value.replace(/\D/g, "")) : null;
  const dueDate = date && netDays !== null ? addDays(date.value, netDays) : null;

  const fields: ExtractedField[] = [
    mk("vendor", "Vendor", vendor, 0),
    mk("invoice", "Invoice", invoice, 1, (v) => v.toUpperCase()),
    mk("date", "Date", date, 2),
    mk("po", "PO", po, 3, (v) => v.toUpperCase().replace(/^PO(\d)/, "PO-$1")),
    mk("total", "Total", total, 4, (v) => money(Number(v.replace(/,/g, "")))),
    mk("terms", "Terms", terms, 5, (v) => (dueDate ? `${v.replace(/\s+/g, " ")} → Due ${dueDate}` : v)),
  ];

  const poKey = fields.find((f) => f.key === "po")!.value;
  const poTotal = poKey ? poRegister[poKey] ?? null : null;
  let poCheck: PoCheck;
  if (totalNum === null || poTotal === null) {
    poCheck = {
      status: "review",
      poTotal,
      delta: null,
      message: totalNum === null ? "No total to compare. Sent to a person with the reason attached." : "No matching PO on file. Sent to a person with the reason attached.",
    };
  } else if (Math.abs(totalNum - poTotal) < 0.005) {
    poCheck = { status: "matched", poTotal, delta: 0, message: `Matched (PO total ${money(poTotal)})` };
  } else {
    const delta = Math.round((totalNum - poTotal) * 100) / 100;
    const over = delta > 0;
    poCheck = {
      status: "exception",
      poTotal,
      delta,
      message: `Exception: ${money(Math.abs(delta))} ${over ? "over" : "under"} PO. Sent to a person with the reason attached.`,
    };
  }
  return { fields, dueDate, poCheck, outcome: poCheck.status === "matched" ? "matched" : "exception", total: totalNum };
}
