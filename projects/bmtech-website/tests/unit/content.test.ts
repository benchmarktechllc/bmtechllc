import { describe, expect, it } from "vitest";
import {
  agents,
  articles,
  businessFunctions,
  caseStudies,
  credentials,
  industries,
  methodSteps,
  tags,
} from "../../src/content";
import {
  validateAgent,
  validateArticle,
  validateBusinessFunction,
  validateCaseStudy,
  validateContentGraph,
  validateCredential,
  validateIndustry,
  validateMethodStep,
} from "../../src/core/content/validate";

type Rec = Record<string, unknown>;
const clone = <T>(x: T): T => structuredClone(x);

const FUNCTION_NAMES = ["Sales", "Customer Support", "Finance", "Operations", "HR", "IT"];
const INDUSTRY_NAMES = [
  "Healthcare",
  "Manufacturing",
  "Professional Services",
  "Retail",
  "Logistics",
  "Financial Services",
];

const graph = () => ({
  agents,
  industries,
  caseStudies,
  articles,
  tags,
  methodSteps,
  credentials,
  businessFunctions,
});

describe("content volumes (SPEC 6a)", () => {
  it("has the required counts", () => {
    expect(agents).toHaveLength(12);
    expect(businessFunctions).toHaveLength(6);
    expect(industries).toHaveLength(6);
    expect(caseStudies).toHaveLength(4);
    expect(articles).toHaveLength(6);
    expect(tags.length).toBeGreaterThanOrEqual(4);
    expect(methodSteps).toHaveLength(5);
    expect(credentials).toHaveLength(3);
  });

  it("uses the named functions and industries", () => {
    expect(businessFunctions.map((f) => f.name).sort()).toEqual([...FUNCTION_NAMES].sort());
    expect(industries.map((i) => i.name).sort()).toEqual([...INDUSTRY_NAMES].sort());
  });

  it("has method steps ordered 1..5", () => {
    expect(methodSteps.map((m) => m.order).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("has exactly 2 agents per function", () => {
    for (const f of businessFunctions) {
      expect(
        agents.filter((a) => a.functionId === f.id),
        f.id,
      ).toHaveLength(2);
    }
  });

  it("articles use at least 4 distinct tags", () => {
    expect(new Set(articles.flatMap((a) => a.tagIds)).size).toBeGreaterThanOrEqual(4);
  });
});

describe("every item validates", () => {
  const cases: [string, readonly unknown[], (i: unknown) => string[]][] = [
    ["agent", agents, validateAgent],
    ["industry", industries, validateIndustry],
    ["case study", caseStudies, validateCaseStudy],
    ["article", articles, validateArticle],
    ["method step", methodSteps, validateMethodStep],
    ["credential", credentials, validateCredential],
    ["function", businessFunctions, validateBusinessFunction],
  ];
  for (const [name, items, fn] of cases) {
    it(`all ${name}s are valid`, () => {
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) expect(fn(item), JSON.stringify(item).slice(0, 60)).toEqual([]);
    });
  }

  it("agent readinessBands only use known values", () => {
    const ok = new Set(["Foundations", "Emerging", "Ready"]);
    for (const a of agents) {
      expect(a.readinessBands.length).toBeGreaterThan(0);
      for (const b of a.readinessBands) expect(ok.has(b), a.id).toBe(true);
    }
  });
});

describe("validators reject bad items", () => {
  it("rejects non-objects", () => {
    for (const fn of [
      validateAgent,
      validateIndustry,
      validateCaseStudy,
      validateArticle,
      validateMethodStep,
      validateCredential,
      validateBusinessFunction,
    ]) {
      expect(fn(null).length).toBeGreaterThan(0);
      expect(fn("x").length).toBeGreaterThan(0);
      expect(fn(undefined).length).toBeGreaterThan(0);
    }
  });

  it("rejects a missing field and an empty string (agent)", () => {
    const missing = clone(agents[0]) as unknown as Rec;
    delete missing.summary;
    expect(validateAgent(missing).length).toBeGreaterThan(0);
    const empty = { ...clone(agents[0]), name: "" };
    expect(validateAgent(empty).length).toBeGreaterThan(0);
    const blank = { ...clone(agents[0]), name: "   " };
    expect(validateAgent(blank).length).toBeGreaterThan(0);
  });

  it("rejects bad readiness band and empty arrays (agent)", () => {
    expect(
      validateAgent({ ...clone(agents[0]), readinessBands: ["Expert"] }).length,
    ).toBeGreaterThan(0);
    expect(validateAgent({ ...clone(agents[0]), scriptedSteps: [] }).length).toBeGreaterThan(0);
  });

  it("rejects illustrative !== true", () => {
    expect(
      validateCaseStudy({ ...clone(caseStudies[0]), illustrative: false }).length,
    ).toBeGreaterThan(0);
    const noFlag = clone(caseStudies[0]) as unknown as Rec;
    delete noFlag.illustrative;
    expect(validateCaseStudy(noFlag).length).toBeGreaterThan(0);
    expect(validateArticle({ ...clone(articles[0]), illustrative: false }).length).toBeGreaterThan(
      0,
    );
    expect(
      validateCredential({ ...clone(credentials[0]), illustrative: false }).length,
    ).toBeGreaterThan(0);
  });

  it("rejects bad types for other content", () => {
    expect(validateIndustry({ ...clone(industries[0]), painPoints: "x" }).length).toBeGreaterThan(
      0,
    );
    expect(validateIndustry({ ...clone(industries[0]), id: "" }).length).toBeGreaterThan(0);
    expect(
      validateBusinessFunction({ ...clone(businessFunctions[0]), summary: "" }).length,
    ).toBeGreaterThan(0);
    expect(validateMethodStep({ ...clone(methodSteps[0]), order: "1" }).length).toBeGreaterThan(0);
    expect(
      validateMethodStep({ ...clone(methodSteps[0]), deliverables: [""] }).length,
    ).toBeGreaterThan(0);
    expect(validateArticle({ ...clone(articles[0]), readingMinutes: 0 }).length).toBeGreaterThan(0);
    expect(validateArticle({ ...clone(articles[0]), date: "not-a-date" }).length).toBeGreaterThan(
      0,
    );
    expect(validateArticle({ ...clone(articles[0]), date: "2026-02-31" }).length).toBeGreaterThan(
      0,
    );
    expect(validateArticle({ ...clone(articles[0]), body: [] }).length).toBeGreaterThan(0);
  });
});

describe("unique ids and slugs", () => {
  const dupes = (xs: string[]) => xs.filter((x, i) => xs.indexOf(x) !== i);
  it("has unique ids within each collection", () => {
    for (const [name, list] of Object.entries({
      agents,
      industries,
      caseStudies,
      articles,
      tags,
      methodSteps,
      credentials,
      businessFunctions,
    })) {
      expect(dupes(list.map((x) => x.id)), name).toEqual([]);
    }
  });
  it("has unique slugs for agents, case studies and articles", () => {
    for (const list of [agents, caseStudies, articles]) {
      expect(dupes(list.map((x) => x.slug))).toEqual([]);
    }
  });
});

describe("cross-references resolve", () => {
  const fIds = new Set(businessFunctions.map((f) => f.id));
  const iIds = new Set(industries.map((i) => i.id));
  const aIds = new Set(agents.map((a) => a.id));
  const tIds = new Set(tags.map((t) => t.id));

  it("agent -> function and industries", () => {
    for (const a of agents) {
      expect(fIds.has(a.functionId), a.id).toBe(true);
      expect(a.industryIds.length).toBeGreaterThan(0);
      for (const i of a.industryIds) expect(iIds.has(i), `${a.id}:${i}`).toBe(true);
    }
  });
  it("case study -> industry and agents", () => {
    for (const c of caseStudies) {
      expect(iIds.has(c.industryId), c.id).toBe(true);
      expect(c.agentIds.length).toBeGreaterThan(0);
      for (const a of c.agentIds) expect(aIds.has(a), `${c.id}:${a}`).toBe(true);
    }
  });
  it("article -> tags", () => {
    for (const a of articles) {
      expect(a.tagIds.length).toBeGreaterThan(0);
      for (const t of a.tagIds) expect(tIds.has(t), `${a.id}:${t}`).toBe(true);
    }
  });
  it("validateContentGraph is clean on real content", () => {
    expect(validateContentGraph(graph())).toEqual([]);
  });
});

describe("validateContentGraph detects problems", () => {
  it("reports dangling references", () => {
    const g = clone(graph());
    g.agents[0].functionId = "does-not-exist";
    g.agents[1].industryIds = ["nope-industry"];
    g.caseStudies[0].agentIds = ["nope-agent"];
    g.caseStudies[1].industryId = "nope-industry-2";
    g.articles[0].tagIds = ["nope-tag"];
    const errs = validateContentGraph(g).join("\n");
    for (const needle of [
      "does-not-exist",
      "nope-industry",
      "nope-agent",
      "nope-industry-2",
      "nope-tag",
    ]) {
      expect(errs).toContain(needle);
    }
  });
  it("reports non-contiguous or duplicate method step order", () => {
    const g = clone(graph());
    g.methodSteps = g.methodSteps.map((m) => ({ ...m, order: m.order === 2 ? 1 : m.order }));
    expect(validateContentGraph(g).join("\n")).toContain("order");
    const h = clone(graph());
    h.methodSteps = h.methodSteps.map((m) => ({ ...m, order: m.order === 5 ? 9 : m.order }));
    expect(validateContentGraph(h).join("\n")).toContain("order");
  });
  it("reports duplicate ids and slugs", () => {
    const g = clone(graph());
    g.agents[1].id = g.agents[0].id;
    g.articles[1].slug = g.articles[0].slug;
    expect(validateContentGraph(g).length).toBeGreaterThanOrEqual(2);
  });
});

describe("illustrative labelling", () => {
  it("case studies, articles and credentials are all illustrative === true", () => {
    for (const x of [...caseStudies, ...articles, ...credentials]) {
      expect((x as { illustrative: unknown }).illustrative, x.id).toBe(true);
    }
  });
});

describe("banned patterns", () => {
  const strings = (v: unknown, out: string[] = []): string[] => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
    else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
    return out;
  };
  const keys = (v: unknown, out: string[] = []): string[] => {
    if (Array.isArray(v)) v.forEach((x) => keys(x, out));
    else if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        out.push(k);
        keys(x, out);
      }
    }
    return out;
  };
  const all = graph();
  const text = strings(all);

  it("has text to scan", () => {
    expect(text.length).toBeGreaterThan(100);
  });
  it("has no company suffixes", () => {
    const re = /\b(Inc|LLC|Ltd|Corp|Co|GmbH|PLC)\b\.?/;
    for (const t of text) expect(t, t).not.toMatch(re);
  });
  it("has no quotation-style testimonials", () => {
    const re = /["“”][^"“”]{15,}["“”]/;
    for (const t of text) expect(t, t).not.toMatch(re);
  });
  it("has no percentage or currency result claims", () => {
    for (const t of text) {
      expect(t, t).not.toMatch(/\d\s?%/);
      expect(t, t).not.toMatch(/[$€£]\s?\d/);
      expect(t, t).not.toMatch(/\bpercent\b/i);
    }
  });
  it("has no logo, image or url fields or values", () => {
    for (const k of keys(all)) expect(k).not.toMatch(/logo|image|img|url|href|src|photo|avatar/i);
    for (const t of text)
      expect(t, t).not.toMatch(/https?:\/\/|www\.|\.(png|jpe?g|svg|gif|webp)\b/i);
  });
});

describe("URL-safe routing keys (Slice 8)", () => {
  it("agent slugs are unique and match ^[a-z0-9-]+$", () => {
    const slugs = agents.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
  });
  it("industry and function ids are URL-safe and unique", () => {
    for (const list of [industries, businessFunctions]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    }
  });
});
