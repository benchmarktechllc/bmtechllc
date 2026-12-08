// ~30 passages of BMTech's own published content. First sentence of `text` is the direct answer.
import { approach } from "../../content/approach";
import { faq } from "../../content/faq";
import { security } from "../../content/security";
import { solutions } from "../../content/solutions";

export type PassageSource = "FAQ" | "Security" | "Approach" | "Solutions" | "About";
export interface Passage {
  id: string;
  source: PassageSource;
  title: string;
  text: string;
  /** Element id of the section on the site that holds this passage. */
  anchor: string;
}

export const corpus: Passage[] = [
  ...faq.map<Passage>((f) => ({ id: `faq-${f.id}`, source: "FAQ", title: f.q, text: f.a.join(" "), anchor: `faq-${f.id}` })),
  ...security.map<Passage>((s) => ({ id: `security-${s.id}`, source: "Security", title: s.title, text: s.body, anchor: `security-${s.id}` })),
  ...approach.map<Passage>((a) => ({ id: `approach-${a.id}`, source: "Approach", title: a.title, text: a.summary, anchor: `approach-${a.id}` })),
  ...solutions.map<Passage>((s) => ({ id: `solution-${s.slug}`, source: "Solutions", title: s.name, text: s.summary, anchor: `solution-${s.slug}` })),
  {
    id: "about-what",
    source: "About",
    title: "What BMTech does",
    text: "BMTech offers AI workflow assessment and automation implementation services. We start with an AI-readiness assessment of one process, then turn the findings into an implementation proposal. The path is a teardown, one agreed number, the build, and a handover so your team owns the system.",
    anchor: "about",
  },
  {
    id: "about-where",
    source: "About",
    title: "Where BMTech is based",
    text: "Benchmark Technologies, known as BMTech, is based in New York, NY and was founded in 2026. The team is three people, and the working time zone is Eastern.",
    anchor: "about-where",
  },
  {
    id: "about-need",
    source: "About",
    title: "What we need from you",
    text: "A working session with the person who actually does the work, system access scoped to the process, sample data, and one decision-maker who can answer questions within a business day.",
    anchor: "about-need",
  },
];
