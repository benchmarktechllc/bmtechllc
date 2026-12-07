import type { Article, AtLeastTwo, Tag } from "../../core/content/schema";

export const tags: Tag[] = [
  { id: "strategy", name: "Strategy" },
  { id: "engineering", name: "Engineering" },
  { id: "governance", name: "Governance" },
  { id: "operations", name: "Operations" },
  { id: "data", name: "Data" },
];

export const articles: AtLeastTwo<Article> = [
  {
    id: "art-start-small",
    slug: "start-small-with-agents",
    title: "Start small with agents",
    summary: "Why a narrow first use case beats a broad first ambition.",
    tagIds: ["strategy", "operations"],
    date: "2026-01-12",
    readingMinutes: 4,
    body: [
      "Teams often begin with the biggest process they can find. A narrow, well-understood task is a safer start.",
      "Pick work that is repetitive, has clear inputs and has an obvious reviewer. Learn from that before widening scope.",
    ],
    illustrative: true,
  },
  {
    id: "art-human-loop",
    slug: "keeping-people-in-the-loop",
    title: "Keeping people in the loop",
    summary: "Where review steps belong in an automated workflow.",
    tagIds: ["governance", "strategy"],
    date: "2026-02-03",
    readingMinutes: 5,
    body: [
      "Automation works best when it is clear who approves what. Put review where mistakes cost the most.",
      "Record each decision so the trail can be inspected later.",
    ],
    illustrative: true,
  },
  {
    id: "art-data-ready",
    slug: "is-your-data-ready",
    title: "Is your data ready?",
    summary: "A short checklist for judging data readiness before a pilot.",
    tagIds: ["data", "engineering"],
    date: "2026-02-24",
    readingMinutes: 6,
    body: [
      "Agents are only as dependable as the information they read. Check where the data lives and who owns it.",
      "Look for gaps, duplicates and stale records before building anything on top.",
    ],
    illustrative: true,
  },
  {
    id: "art-integration",
    slug: "integrating-with-existing-systems",
    title: "Integrating with existing systems",
    summary: "Practical patterns for connecting agents to the tools you already run.",
    tagIds: ["engineering", "operations"],
    date: "2026-03-17",
    readingMinutes: 5,
    body: [
      "Most value comes from working inside current tools rather than replacing them.",
      "Prefer small, well-defined interfaces and make failures visible rather than silent.",
    ],
    illustrative: true,
  },
  {
    id: "art-guardrails",
    slug: "guardrails-that-help",
    title: "Guardrails that help",
    summary: "Designing limits that protect people without slowing them down.",
    tagIds: ["governance", "engineering"],
    date: "2026-04-07",
    readingMinutes: 4,
    body: [
      "Good guardrails are specific. State what an agent may do, what it may not, and when it must ask.",
      "Review the limits regularly as the work and the risks change.",
    ],
    illustrative: true,
  },
  {
    id: "art-measure-pilot",
    slug: "measuring-a-pilot",
    title: "Measuring a pilot",
    summary: "Choosing measures that tell you whether to continue.",
    tagIds: ["data", "strategy", "operations"],
    date: "2026-05-05",
    readingMinutes: 5,
    body: [
      "Decide before the pilot starts what success looks like and how it will be observed.",
      "Combine simple counts with feedback from the people doing the work.",
    ],
    illustrative: true,
  },
];
