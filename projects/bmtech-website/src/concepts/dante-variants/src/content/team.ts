// The ONLY file in the repo that may contain team names. The second co-founder's full name (first and last) may appear
// only here and in the rendered team section (owner, 2026-12-06 5:34 PM ET). Insight cards and all other copy stay "BMTech team".
// Titles and bios are drafts (PH-10) until each person approves. The approved profile URL remains an exact-match allowlist exception.
export interface TeamLink {
  label: string;
  /** null = placeholder (see `placeholder`). */
  href: string | null;
  placeholder?: "PH-03";
}

export interface TeamMember {
  id: "dante" | "anwar" | "fanuel";
  name: string;
  initials: string;
  title: string;
  bio: string;
  /** Title and bio are drafts that need approval. */
  draftPlaceholder: "PH-10";
  /** Headshot is an initials monogram until PH-02 is resolved. */
  headshotPlaceholder: "PH-02";
  links: TeamLink[];
}

export const team: TeamMember[] = [
  {
    id: "dante",
    name: "Dante Paniccia",
    initials: "DP",
    title: "Co-founder, Technical Delivery",
    bio: "Leads scoping, engineering standards and delivery.",
    draftPlaceholder: "PH-10",
    headshotPlaceholder: "PH-02",
    links: [{ label: "LinkedIn", href: "https://www.linkedin.com/in/dante-paniccia/" }],
  },
  {
    id: "anwar",
    name: "Anwar Hussein",
    initials: "AH",
    title: "Co-founder, Business Development and Partnerships",
    bio: "Leads outreach, pipeline and partnerships, and shapes the client-facing demos.",
    draftPlaceholder: "PH-10",
    headshotPlaceholder: "PH-02",
    links: [{ label: "LinkedIn", href: "https://www.linkedin.com/in/anwar-hussein-phd-645b96140/" }],
  },
  {
    id: "fanuel",
    name: "Fanuel Anteneh",
    initials: "FA",
    title: "AI Engineer",
    bio: "Builds agents and tooling.",
    draftPlaceholder: "PH-10",
    headshotPlaceholder: "PH-02",
    // No profile URL exists in the sources (owner answer: none). Shown as a labelled slot until one is supplied; add the URL here and to the allowlist by hash.
    links: [{ label: "LinkedIn", href: null, placeholder: "PH-03" }],
  },
];
