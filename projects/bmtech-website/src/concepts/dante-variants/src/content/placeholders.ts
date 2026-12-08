// Items still open. Project-specific slots were replaced by PH-16 and PH-17 on Dec 7 (owner change); PH-05, PH-07, PH-08 and PH-13 were removed with the projects they described.
// Anything resolved lives in config.ts / facts.ts / team.ts, not here.
export type PlaceholderKind = "unknown" | "draft";

export interface PlaceholderItem {
  id: string;
  label: string;
  /** "unknown" = no value exists yet. "draft" = text exists but needs approval. */
  kind: PlaceholderKind;
  owner: string;
  note: string;
  /** Default text rendered inside the Placeholder tag. */
  text: string;
}

export const placeholders: PlaceholderItem[] = [
  { id: "PH-01", label: "Public contact email", kind: "unknown", owner: "Owner", note: "No public inbox address exists yet.", text: "Contact email to confirm" },
  { id: "PH-02", label: "Headshots", kind: "unknown", owner: "Each person", note: "Initials monograms show until real photos arrive.", text: "Headshot to supply" },
  { id: "PH-03", label: "Co-founder profile link (resolved)", kind: "unknown", owner: "Owner", note: "Resolved 2026-12-06: owner confirmed the LinkedIn link; kept so old references resolve, not rendered.", text: "Profile link pending" },
  { id: "PH-04", label: "Scheduling link (Cal.com)", kind: "unknown", owner: "Owner", note: "Resolved 2026-12-06: SCHEDULING_URL = cal.com/bmtech/30min. Kept so old references resolve; not rendered as a placeholder.", text: "Scheduling link" },
  { id: "PH-06", label: "Privacy policy and terms, plus the analytics note", kind: "unknown", owner: "Owner", note: "No policy pages exist yet. The analytics note must match what the site actually does.", text: "Policy text to supply" },
  { id: "PH-09", label: "Partner-with-us link", kind: "unknown", owner: "Both partners", note: "Optional. Subcontracting and partnering with small teams.", text: "Partner link to confirm" },
  { id: "PH-10", label: "Titles and bios approval", kind: "draft", owner: "Each person", note: "Drafted from real work. Each person approves their own.", text: "drafted, needs approval" },
  { id: "PH-11", label: "Hero and offer copy approval", kind: "draft", owner: "Marketing owner", note: "Marketing is the business-development co-founder's call. Show the hero and offer copy to them before launch.", text: "drafted, needs approval" },
  { id: "PH-12", label: "Who answers leads and the response time", kind: "draft", owner: "Both partners", note: "Proposal: the business-development co-founder replies to every lead, the technical co-founder runs the teardown, within one business day.", text: "named person, within 1 business day" },
  { id: "PH-14", label: "Build durations", kind: "unknown", owner: "Owner", note: "Only \"a few days\" for the write-up and \"weeks\" for a first build are documented.", text: "duration to confirm" },
  { id: "PH-15", label: "Project screenshots (fictional data)", kind: "unknown", owner: "Owner", note: "Screenshots of approved projects, with fictional data and labelled as such. Each slot shows a labelled placeholder until a real screenshot is supplied.", text: "screenshot to supply" },
  { id: "PH-16", label: "Projects and case studies", kind: "unknown", owner: "Owner", note: "Portfolio titles, summaries and case studies. Each card shows a labelled placeholder until the owner supplies an approved project.", text: "Project to be added" },
  { id: "PH-17", label: "Project figures", kind: "unknown", owner: "Owner", note: "Proof figures such as counts or hours saved. Each needs a real number and a stated source before it is shown.", text: "Figure to be added" },
];

export const placeholderById = (id: string): PlaceholderItem | undefined => placeholders.find((p) => p.id === id);
