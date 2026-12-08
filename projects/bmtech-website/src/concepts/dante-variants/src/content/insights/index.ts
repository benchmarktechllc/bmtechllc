import { PORTAL_ORIGIN } from "../config";

export type InsightStatus = "draft" | "published";
// Portal owner codes. Display: insightAuthor(). Names render only in the team section (owner rule), so cards say "BMTech team" until the owner extends that.
export type InsightOwner = "ah" | "fa" | "team";
export const insightAuthor = (_o: InsightOwner): string => "BMTech team";

/** A page of BMTech's public portal. `href` is external: it opens the portal. */
export interface Insight {
  slug: string;
  title: string;
  owner: InsightOwner;
  /** Portal "updated" date, YYYY-MM-DD. */
  date: string;
  section: string;
  status: InsightStatus;
  /** At most two lines. */
  summary: string;
  href: string;
}

// The 17 real portal pages, newest first. Source: the portal's page index (title, owner, updated, section, status, description).
// Drafts are internal: they are not exported as `insights`, so no variant lists them and no /insights/<slug> page exists for them.
export const allPortalPages: Insight[] = [
  {
    slug: "security-guide-defending-against-indirect-prompt-injection-in-rag-architectures",
    title: "Security Guide: Defending Against Indirect Prompt Injection in RAG Architectures",
    owner: "fa",
    date: "2026-09-07",
    section: "guide",
    status: "published",
    summary: "Mechanics of direct and indirect prompt injection, RAG vulnerability vectors, structural defense strategies, and architectural safeguards.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/guide/security-guide-defending-against-indirect-prompt-injection-in-rag-architectures/",
  },
  {
    slug: "comprehensive-guide-to-rag-chunking-strategies",
    title: "Comprehensive Guide to RAG Chunking Strategies",
    owner: "fa",
    date: "2026-09-02",
    section: "reference",
    status: "published",
    summary: "Comprehensive overview of RAG chunking strategies, core trade-offs, advanced semantic techniques, and implementation best practices.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/comprehensive-guide-to-rag-chunking-strategies/",
  },
  {
    slug: "forward-deployed-software-development-lifecycle",
    title: "Forward Deployed Software Development Lifecycle",
    owner: "fa",
    date: "2026-09-02",
    section: "guide",
    status: "published",
    summary: "Continuous, embedded enterprise software execution model mapping FDE roles, deliverables, and risks across six phases.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/guide/forward-deployed-software-development-lifecycle/",
  },
  {
    slug: "embedding-types-vector-architectures",
    title: "Embedding Types & Vector Architectures",
    owner: "fa",
    date: "2026-09-01",
    section: "reference",
    status: "published",
    summary: "Overview of vector embedding architectures, non-text modalities, key trade-offs, and engineering decision rules for AI retrieval systems.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/embedding-types-vector-architectures/",
  },
  {
    slug: "local-vs-remote-embeddings-and-hybrid-system-design",
    title: "Local vs. Remote Embeddings and Hybrid System Design",
    owner: "fa",
    date: "2026-09-01",
    section: "reference",
    status: "published",
    summary: "Explanation of text embeddings, encoder vs. decoder model roles, local vs. OpenAI API trade-offs, and hybrid system design.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/local-vs-remote-embeddings-and-hybrid-system-design/",
  },
  {
    slug: "software-project-development-plan",
    title: "Software Project Development Plan",
    owner: "fa",
    date: "2026-09-01",
    section: "methodology",
    status: "published",
    summary: "End-to-end software development phases, deliverables, and risks.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/methodology/software-project-development-plan/",
  },
  {
    slug: "tokenization-and-cl100k-base",
    title: "Tokenization and cl100k_base",
    owner: "fa",
    date: "2026-09-01",
    section: "reference",
    status: "published",
    summary: "Tokenization basics, OpenAI's cl100k_base vocabulary, its key advantages, and 100k token efficiency tradeoffs.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/tokenization-and-cl100k-base/",
  },
  {
    slug: "hybrid-search-rrf-bm25-rag-evaluation-conceptual-cheatsheet",
    title: "Hybrid Search, RRF, BM25 & RAG Evaluation Conceptual Cheatsheet",
    owner: "fa",
    date: "2026-08-25",
    section: "reference",
    status: "published",
    summary: "A conceptual guide covering BM25, vector search, Reciprocal Rank Fusion (RRF), and RAG evaluation metrics.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/hybrid-search-rrf-bm25-rag-evaluation-conceptual-cheatsheet/",
  },
  {
    slug: "new-project-guide",
    title: "New Project Guide (Engineering)",
    owner: "ah",
    date: "2026-08-17",
    section: "playbooks",
    status: "draft",
    summary: "Phase-by-phase engineering checklist for a new client project, from intake after contract signature through kickoff, build, and handoff, with a…",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/playbooks/new-project-guide/",
  },
  {
    slug: "rag-architecture-production-best-practices",
    title: "RAG Architecture & Production Best Practices",
    owner: "ah",
    date: "2026-08-17",
    section: "reference",
    status: "draft",
    summary: "A reference guide for production RAG systems covering document chunking strategies, hybrid retrieval, re-ranking, prompt grounding, and evaluation…",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/rag-architecture-production-best-practices/",
  },
  {
    slug: "implementing-a-project-with-claude-code",
    title: "Implementing a Project with Claude Code",
    owner: "ah",
    date: "2026-08-09",
    section: "playbooks",
    status: "draft",
    summary: "A practical guide to setting up and running a project so that Claude Code produces verifiable, reviewable work instead of plausible-looking output.",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/playbooks/implementing-a-project-with-claude-code/",
  },
  {
    slug: "portal-authoring-architecture",
    title: "Portal Authoring Architecture",
    owner: "team",
    date: "2026-08-09",
    section: "guide",
    status: "published",
    summary: "How the portal's in-browser create, edit, and delete features actually work — what runs where, why a token is required, and what happens between…",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/guide/portal-authoring-architecture/",
  },
  {
    slug: "ai-engineering-topics",
    title: "AI Engineering Guide: LLMs, RAG, Production Systems, and ML Fundamentals",
    owner: "ah",
    date: "2026-08-02",
    section: "reference",
    status: "draft",
    summary: "An internal reference covering LLMs, RAG, production AI system design, and ML fundamentals, with a working answer plus one recommended deep-dive…",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/ai-engineering-topics/",
  },
  {
    slug: "agentic-ai-in-38-min",
    title: "Agentic AI — Reference Notes",
    owner: "ah",
    date: "2026-08-01",
    section: "reference",
    status: "draft",
    summary: "Reference notes on agentic AI design patterns, autonomy levels, context engineering, and task decomposition, distilled from an external video…",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/agentic-ai-in-38-min/",
  },
  {
    slug: "evaluating-rag-quality",
    title: "Evaluating RAG Quality — What Actually Matters",
    owner: "ah",
    date: "2026-07-28",
    section: "reference",
    status: "published",
    summary: "A practical framework for evaluating retrieval-augmented generation systems beyond basic accuracy metrics, covering retrieval quality, answer…",
    href: PORTAL_ORIGIN + "/bmtechllc/portal/reference/evaluating-rag-quality/",
  },
];

/** The public pages: published only (12 of the 17). Every list, count and detail route reads this. */
export const insights: Insight[] = allPortalPages.filter((i) => i.status === "published");

export const insightSections = ["all", ...Array.from(new Set(insights.map((i) => i.section)))] as const;

/** Newest published pages first. Drafts are excluded. */
export function latestPublished(n: number = insights.length): Insight[] {
  return insights.filter((i) => i.status === "published").slice(0, Math.max(0, n));
}
