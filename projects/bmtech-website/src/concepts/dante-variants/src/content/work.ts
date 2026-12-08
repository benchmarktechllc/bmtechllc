export type WorkTag = "To be added";

/** Portfolio entries are labelled placeholders until the owner supplies real, approved projects (PH-16). No invented projects, clients or figures. */
export interface WorkItem {
  slug: string;
  title: string;
  tag: WorkTag;
  summary: string;
  placeholder: "PH-16";
}

/** Headline proof strip. Slots only: every figure needs a real, sourced number from the owner (PH-17). */
export interface ProofStat { id: string; label: string; placeholder: "PH-17" }

export const proofStats: ProofStat[] = [
  { id: "stat-1", label: "Project figure", placeholder: "PH-17" },
  { id: "stat-2", label: "Project figure", placeholder: "PH-17" },
  { id: "stat-3", label: "Project figure", placeholder: "PH-17" },
];

export const work: WorkItem[] = [
  { slug: "project-1", title: "Project to be added", tag: "To be added", summary: "A short description of this project will be added once it is approved.", placeholder: "PH-16" },
  { slug: "project-2", title: "Project to be added", tag: "To be added", summary: "A short description of this project will be added once it is approved.", placeholder: "PH-16" },
  { slug: "project-3", title: "Project to be added", tag: "To be added", summary: "A short description of this project will be added once it is approved.", placeholder: "PH-16" },
];

export const workBySlug = (slug: string): WorkItem | undefined => work.find((w) => w.slug === slug);
