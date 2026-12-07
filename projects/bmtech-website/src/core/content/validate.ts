import type { ContentGraph } from "./schema";

type Rec = Record<string, unknown>;

const BANDS = ["Foundations", "Emerging", "Ready"];

const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

function label(v: Rec): string {
  return isText(v.id) ? v.id : isText(v.slug) ? v.slug : "(no id)";
}

function str(v: Rec, key: string, errs: string[]): void {
  if (!isText(v[key])) errs.push(`${label(v)}: "${key}" must be a non-empty string`);
}

function strList(v: Rec, key: string, errs: string[]): void {
  const x = v[key];
  if (!Array.isArray(x) || x.length === 0 || !x.every(isText)) {
    errs.push(`${label(v)}: "${key}" must be a non-empty array of non-empty strings`);
  }
}

function check(item: unknown, name: string, run: (v: Rec, errs: string[]) => void): string[] {
  if (!isRec(item)) return [`${name}: must be an object`];
  const errs: string[] = [];
  run(item, errs);
  return errs;
}

function illustrative(v: Rec, errs: string[]): void {
  if (v.illustrative !== true) errs.push(`${label(v)}: "illustrative" must be true`);
}

export const validateBusinessFunction = (item: unknown): string[] =>
  check(item, "function", (v, e) => {
    for (const k of ["id", "name", "summary"]) str(v, k, e);
  });

export const validateAgent = (item: unknown): string[] =>
  check(item, "agent", (v, e) => {
    for (const k of ["id", "slug", "name", "functionId", "summary"]) str(v, k, e);
    strList(v, "industryIds", e);
    strList(v, "scriptedSteps", e);
    const b = v.readinessBands;
    if (!Array.isArray(b) || b.length === 0 || !b.every((x) => BANDS.includes(x as string))) {
      e.push(`${label(v)}: "readinessBands" must be a non-empty array of known bands`);
    }
  });

export const validateIndustry = (item: unknown): string[] =>
  check(item, "industry", (v, e) => {
    for (const k of ["id", "name", "summary"]) str(v, k, e);
    strList(v, "painPoints", e);
  });

export const validateCaseStudy = (item: unknown): string[] =>
  check(item, "case study", (v, e) => {
    for (const k of [
      "id",
      "slug",
      "title",
      "industryId",
      "summary",
      "challenge",
      "approach",
      "outcome",
    ]) {
      str(v, k, e);
    }
    strList(v, "agentIds", e);
    illustrative(v, e);
  });

const isRealDate = (d: string): boolean => {
  const t = Date.parse(`${d}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d;
};

export const validateArticle = (item: unknown): string[] =>
  check(item, "article", (v, e) => {
    for (const k of ["id", "slug", "title", "summary"]) str(v, k, e);
    strList(v, "tagIds", e);
    strList(v, "body", e);
    const d = v.date;
    if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d) || !isRealDate(d)) {
      e.push(`${label(v)}: "date" must be an ISO date (YYYY-MM-DD)`);
    }
    const m = v.readingMinutes;
    if (typeof m !== "number" || !Number.isInteger(m) || m < 1) {
      e.push(`${label(v)}: "readingMinutes" must be a positive integer`);
    }
    illustrative(v, e);
  });

export const validateMethodStep = (item: unknown): string[] =>
  check(item, "method step", (v, e) => {
    for (const k of ["id", "name", "summary"]) str(v, k, e);
    strList(v, "deliverables", e);
    const o = v.order;
    if (typeof o !== "number" || !Number.isInteger(o) || o < 1) {
      e.push(`${label(v)}: "order" must be a positive integer`);
    }
  });

export const validateCredential = (item: unknown): string[] =>
  check(item, "credential", (v, e) => {
    for (const k of ["id", "title", "summary"]) str(v, k, e);
    illustrative(v, e);
  });

export function validateContentGraph(g: ContentGraph): string[] {
  const errs: string[] = [];
  const dupes = (name: string, keys: string[], what: string) => {
    const seen = new Set<string>();
    for (const k of keys) {
      if (seen.has(k)) errs.push(`${name}: duplicate ${what} "${k}"`);
      seen.add(k);
    }
  };
  const collections: [string, { id: string; slug?: string }[]][] = [
    ["agents", g.agents],
    ["industries", g.industries],
    ["caseStudies", g.caseStudies],
    ["articles", g.articles],
    ["tags", g.tags],
    ["methodSteps", g.methodSteps],
    ["credentials", g.credentials],
    ["businessFunctions", g.businessFunctions],
  ];
  for (const [name, list] of collections) {
    dupes(
      name,
      list.map((x) => x.id),
      "id",
    );
    if (list.some((x) => x.slug !== undefined)) {
      dupes(
        name,
        list.map((x) => x.slug ?? ""),
        "slug",
      );
    }
  }

  const orders = g.methodSteps.map((m) => m.order).sort((a, b) => a - b);
  if (orders.some((o, i) => o !== i + 1)) {
    errs.push(
      `methodSteps: "order" must be unique and contiguous from 1, got [${orders.join(", ")}]`,
    );
  }

  const fIds = new Set(g.businessFunctions.map((f) => f.id));
  const iIds = new Set(g.industries.map((i) => i.id));
  const aIds = new Set(g.agents.map((a) => a.id));
  const tIds = new Set(g.tags.map((t) => t.id));
  const miss = (from: string, field: string, id: string) =>
    errs.push(`${from}: ${field} references unknown id "${id}"`);

  for (const a of g.agents) {
    if (!fIds.has(a.functionId)) miss(a.id, "functionId", a.functionId);
    for (const i of a.industryIds) if (!iIds.has(i)) miss(a.id, "industryIds", i);
  }
  for (const c of g.caseStudies) {
    if (!iIds.has(c.industryId)) miss(c.id, "industryId", c.industryId);
    for (const a of c.agentIds) if (!aIds.has(a)) miss(c.id, "agentIds", a);
  }
  for (const a of g.articles) {
    for (const t of a.tagIds) if (!tIds.has(t)) miss(a.id, "tagIds", t);
  }
  return errs;
}
