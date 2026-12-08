import { describe, expect, it } from "vitest";
import { articles, tags } from "../../src/content";
import {
  MAX_QUERY_LENGTH,
  articleCountLabel,
  insightsFilterQuery,
  normalizeQuery,
  parseInsightsFilter,
  resolveTextOnUrlChange,
  searchArticles,
  type InsightsFilter,
} from "../../src/core/insights";

const tagIds = tags.map((t) => t.id);
const q = (s: string) => new URLSearchParams(s);
const none: InsightsFilter = { query: "", tagId: null };
const ids = (list: readonly { id: string }[]) => list.map((a) => a.id);
const all = [...articles];

describe("normalizeQuery", () => {
  it("trims, collapses whitespace and lowercases", () => {
    expect(normalizeQuery("  Start   SMALL \t now ")).toBe("start small now");
    expect(normalizeQuery("")).toBe("");
    expect(normalizeQuery("   ")).toBe("");
  });
  it("cuts to MAX_QUERY_LENGTH", () => {
    expect(MAX_QUERY_LENGTH).toBe(100);
    expect(normalizeQuery("a".repeat(500))).toHaveLength(100);
  });
});

describe("searchArticles", () => {
  it("returns all articles in content order for an empty filter", () => {
    expect(ids(searchArticles(all, tags, none))).toEqual(ids(all));
  });
  it("matches title, case-insensitively", () => {
    expect(ids(searchArticles(all, tags, { ...none, query: "GUARDRAILS" }))).toContain(
      "art-guardrails",
    );
  });
  it("matches summary text", () => {
    const r = searchArticles(all, tags, { ...none, query: "narrow first use case" });
    expect(r.length).toBeGreaterThan(0);
    for (const a of r) expect(a.summary.toLowerCase()).toContain("narrow");
  });
  it("matches body text", () => {
    const r = searchArticles(all, tags, { ...none, query: "record each decision" });
    expect(ids(r)).toEqual(["art-human-loop"]);
  });
  it("matches tag names", () => {
    const r = searchArticles(all, tags, { ...none, query: "governance" });
    expect(ids(r)).toEqual(
      ids(
        all.filter((a) => a.tagIds.includes("governance") || /governance/i.test(JSON.stringify(a))),
      ),
    );
    expect(r.length).toBeGreaterThanOrEqual(2);
  });
  it("requires every term to appear (AND), in any field", () => {
    expect(ids(searchArticles(all, tags, { ...none, query: "start agents" }))).toEqual([
      "art-start-small",
    ]);
    expect(searchArticles(all, tags, { ...none, query: "start zzzqx" })).toEqual([]);
  });
  it("filters by tag", () => {
    const r = searchArticles(all, tags, { ...none, tagId: "governance" });
    expect(ids(r)).toEqual(ids(all.filter((a) => a.tagIds.includes("governance"))));
    expect(r).toHaveLength(2);
  });
  it("combines query and tag with AND", () => {
    const r = searchArticles(all, tags, { query: "pilot", tagId: "governance" });
    for (const a of r) expect(a.tagIds).toContain("governance");
    expect(searchArticles(all, tags, { query: "zzzqx", tagId: "data" })).toEqual([]);
  });
  it("keeps content order and does not mutate input", () => {
    const copy = structuredClone(all);
    const r = searchArticles(all, tags, { ...none, query: "a" });
    const order = ids(all);
    expect(ids(r)).toEqual(order.filter((i) => ids(r).includes(i)));
    expect(all).toEqual(copy);
  });
  it("treats regex and markup characters literally", () => {
    expect(searchArticles(all, tags, { ...none, query: ".*" })).toEqual([]);
    expect(searchArticles(all, tags, { ...none, query: "<script>" })).toEqual([]);
  });
});

describe("parseInsightsFilter", () => {
  it("reads q and a valid tag", () => {
    expect(parseInsightsFilter(q("q=pilot&tag=data"), tagIds)).toEqual({
      query: "pilot",
      tagId: "data",
    });
  });
  it("treats missing params as empty", () => {
    expect(parseInsightsFilter(q(""), tagIds)).toEqual(none);
  });
  it("turns unknown tags into null and keeps q", () => {
    expect(parseInsightsFilter(q("tag=zzz&q=x"), tagIds)).toEqual({ query: "x", tagId: null });
    expect(parseInsightsFilter(q("tag=GOVERNANCE"), tagIds).tagId).toBeNull();
    expect(parseInsightsFilter(q("tag=__proto__"), tagIds).tagId).toBeNull();
  });
  it("normalizes q", () => {
    expect(parseInsightsFilter(q("q=%20%20Hello%20%20World"), tagIds).query).toBe("hello world");
    expect(parseInsightsFilter(q(`q=${"a".repeat(300)}`), tagIds).query).toHaveLength(100);
  });
});

describe("insightsFilterQuery", () => {
  it("is empty for no filter", () => {
    expect(insightsFilterQuery(none)).toBe("");
  });
  it("builds the query string", () => {
    expect(insightsFilterQuery({ query: "pilot", tagId: null })).toBe("?q=pilot");
    expect(insightsFilterQuery({ query: "", tagId: "data" })).toBe("?tag=data");
    expect(insightsFilterQuery({ query: "pilot", tagId: "data" })).toBe("?q=pilot&tag=data");
  });
  it("round-trips, including spaces and special characters", () => {
    for (const query of ["", "pilot", "two words", "a&b=c", "100% <x>", "é ü"])
      for (const tagId of [null, ...tagIds]) {
        const f = { query: normalizeQuery(query), tagId };
        expect(parseInsightsFilter(new URLSearchParams(insightsFilterQuery(f)), tagIds)).toEqual(f);
      }
  });
});

describe("articleCountLabel", () => {
  it("pluralises", () => {
    expect(articleCountLabel(1)).toBe("1 article shown");
    expect(articleCountLabel(0)).toBe("0 articles shown");
    expect(articleCountLabel(6)).toBe("6 articles shown");
  });
});

describe("resolveTextOnUrlChange", () => {
  it("keeps typed text when the URL catches up to a value we wrote earlier", () => {
    // typed "a", debounce wrote "a", user typed "b" before the URL settled
    expect(resolveTextOnUrlChange("ab", "a", "a")).toBeNull();
  });
  it("adopts a URL value we did not write (Back, deep link)", () => {
    expect(resolveTextOnUrlChange("ab", "x", "a")).toBe("x");
    expect(resolveTextOnUrlChange("ab", "x", null)).toBe("x");
  });
  it("keeps text that already matches the URL", () => {
    expect(resolveTextOnUrlChange("  AB ", "ab", null)).toBeNull();
  });
});
