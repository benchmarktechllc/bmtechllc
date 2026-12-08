// Showcase page copy (route <base>showcase/, also the Pages root). Sources: design-refs/*.md, the original brief's
// research summary and design concepts, and the conversion audit. No names of people, no money, no client claims.
// Every statistic below is quoted from the research summary with its source; vendor sources are marked.

export type VariantId = "a" | "b" | "c";

/** The ten objectives of the original brief, in order. The table on every card has one row each. */
export const BRIEF_OBJECTIVES = [
  "Value proposition",
  "Solution catalog",
  "Interactive AI demos",
  "Industry solutions",
  "Portfolio and case studies",
  "ROI calculator",
  "Consulting methodology",
  "Credibility",
  "Insights center",
  "Client acquisition",
] as const;

export const showcaseTitle = {
  eyebrow: "Website review",
  title: "Three designs for the BMTech website, one test",
  lede: "The same content, the same tools and the same facts, shown three ways. Only the layout, the visual language and the order of the path to a conversation change, so the test measures the design and not different claims. Every demo runs on fictional data in your browser, and nothing you type is sent anywhere.",
  note: "The original brief asked for ten things from the site. Each card below shows how that design delivers them.",
};

export interface ResearchPoint { id: string; claim: string; source: string; vendor?: boolean; so: string }

export const researchIntro = "Before any design, we collected what is known about how buyers check out a small consulting firm. These are the findings the three designs are built on.";

export const research: ResearchPoint[] = [
  {
    id: "website",
    claim: "Buyers look at your website first. In a survey of 1,028 professional-services buyers, 80.8% said they look at a firm's website before hiring it, more than searched online (63.2%) or asked colleagues (62.4%).",
    source: "Hinge Research Institute, Beyond Referrals",
    so: "The site is read like a due-diligence file, so it has to answer fit, process and proof on its own.",
  },
  {
    id: "rep-free",
    claim: "Most buyers would rather not talk to a seller early: 67% of B2B buyers prefer a rep-free experience and 45% used AI during a recent purchase. They still want a person when they decide whether something fits their company.",
    source: "Gartner sales surveys, 2025 and 2026",
    so: "Give self-guided tools and a fast, low-friction way to reach a person at the moment of the fit question.",
  },
  {
    id: "verify",
    claim: "Credibility comes from what can be checked: claims that are easy to verify, real people behind the site, easy contact, a professional design and restrained promotion. Hidden prices deter B2B buyers, so show the pricing logic.",
    source: "Stanford Web Credibility Guidelines; Nielsen Norman Group B2B research (summarized by vendors)",
    vendor: true,
    so: "With no named clients yet, BMTech earns trust by being verifiable: real people, systems you can try, a written process and arithmetic shown in full.",
  },
  {
    id: "carry",
    claim: "Services sites score lowest on trust. In a scored review of 150 B2B sites, professional and business services averaged 76.3 against 94.0 for software companies. The advice: make the site carry the information a salesperson would otherwise give.",
    source: "Huemor B2B Website Trust Report, 2026",
    vendor: true,
    so: "Put fit, process and price logic on the page, and put proof next to the claim it supports.",
  },
  {
    id: "first-step",
    claim: "Small first steps and short forms convert. Field count matters more than step count, so ask for contact details first and qualify afterwards. One clear action per page beats several.",
    source: "Form-length studies summarized by FormAssembly and Foundgrove",
    vendor: true,
    so: "Every design saves a lead after name and email, and keeps the first conversation free, short and about one process.",
  },
  {
    id: "no-fake",
    claim: "Never fake proof. Unverifiable big numbers scored lower than modest, named outcomes in BMTech's own review of 23 small AI consultancies, and rules against fake reviews and testimonials have applied since October 2024.",
    source: "BMTech design brief review; US FTC rule on fake reviews",
    so: "No logo wall, no invented statistics, no stand-in testimonials. Anything not yet supplied is shown as a labelled placeholder.",
  },
];

export interface VariantRow { objective: (typeof BRIEF_OBJECTIVES)[number]; how: string }
export interface ShowcaseVariant {
  id: VariantId;
  name: string;
  tagline: string;
  look: string;
  /** Why this design. */
  trust: string;
  audience: string;
  path: string;
  /** Test plan. */
  hypothesis: string;
  rows: VariantRow[];
}

export const showcaseVariants: ShowcaseVariant[] = [
  {
    id: "a",
    name: "A. Proof Ledger",
    tagline: "An engineering firm's public notebook.",
    look: "The shared design language: white and warm grey, navy text, rounded Plus Jakarta Sans headlines, a photo-led hero and coral on actions only. Its own mark is the ledger: numbered rows under a heavy rule, written like a memo.",
    trust: "Everything on the page can be checked. Every metric says how it was measured, every build lists its limits next to its evidence, and the first step is small: a teardown of one process. This is the control in the test.",
    audience: "The careful reader: an owner or operations lead who reads the evidence and the limits before deciding to book. The conversion audit expects the best-qualified leads from this design.",
    path: "Read, then size the hours in the calculator, then book a free 30-minute call about one process. The lead is saved at name and email, and the booking calendar appears right after.",
    hypothesis: "Buyers convert when everything is verifiable and the first step is small.",
    rows: [
      { objective: "Value proposition", how: "A memo-style hero states the offer in one screen: what we build, for whom, and how you will know it worked." },
      { objective: "Solution catalog", how: "/solutions lists six kinds of system as a numbered ledger, each with its best-fit industries, a slot for a proof project and a Try it link." },
      { objective: "Interactive AI demos", how: "/lab holds the four demos (document Q&A, triage, extract, workflow mapper) on fictional data, and each solution page embeds its own." },
      { objective: "Industry solutions", how: "/industries and one page per industry list the common time sinks and load that industry's numbers into the calculator." },
      { objective: "Portfolio and case studies", how: "/work is a ledger with a labelled placeholder row for each project, laid out to carry an evidence line and a limits line once real projects are added." },
      { objective: "ROI calculator", how: "/roi takes three inputs and shows the arithmetic in hours saved, then carries the numbers into the enquiry." },
      { objective: "Consulting methodology", how: "/approach sets out five stages in writing, what you get at each, what we need from you, and the data-handling rules." },
      { objective: "Credibility", how: "/about names the three people, shows how we build and which tools we use, and links the GitHub organization." },
      { objective: "Insights center", how: "/insights lists the published engineering notes from the public portal, filterable by topic." },
      { objective: "Client acquisition", how: "Book a teardown leads to a two-step form, the lead is saved, then the calendar embed. An eight-question assessment is the softer step." },
    ],
  },
  {
    id: "b",
    name: "B. Live Lab",
    tagline: "The site is the demo.",
    look: "The shared design language: white and warm grey, navy text, rounded Plus Jakarta Sans headlines, a photo beside the hero and coral on actions only. Its own mark is the live lab: bordered panels, a working agent in the hero and a phone tab bar.",
    trust: "A working agent in the first seconds stands in for client proof. The home page opens on a triage agent you can type into, and every claim sits next to something you can try. Each demo says plainly what is simulated and what is real.",
    audience: "The hands-on evaluator: someone who would rather try the work than read about it. The conversion audit expects this design to do best with technical buyers and referral partners.",
    path: "Try the demo, browse what we build, then choose: check fit in two minutes, or tell us about one process. The lead is saved at name and email, and the booking calendar follows.",
    hypothesis: "Buyers convert when they try the work in the first ten seconds.",
    rows: [
      { objective: "Value proposition", how: "The headline sits beside a live triage agent, with three short capability lines under it. You see what it does before you read about it." },
      { objective: "Solution catalog", how: "/solutions is a filterable grid of six things we build, and Try it opens the matching demo in a side drawer." },
      { objective: "Interactive AI demos", how: "The home hero demo, plus /lab with four full demos. Each one has a panel that says what is real and what is simulated." },
      { objective: "Industry solutions", how: "/industries covers construction, professional services and back-office work, and the catalog filters by industry." },
      { objective: "Portfolio and case studies", how: "/work shows labelled placeholder cards for projects, and each figure slot will carry a source sentence once a real number is supplied." },
      { objective: "ROI calculator", how: "/roi is laid out like a cost console: your inputs in, hours given back out, and a clear next step." },
      { objective: "Consulting methodology", how: "/approach shows five stages with three checks, the data-handling block and the same six questions answered as everywhere else." },
      { objective: "Credibility", how: "/team names the three people and explains in plain words how every change is tested before it reaches you." },
      { objective: "Insights center", how: "/insights is a changelog-style feed of the portal's technical notes with topic filters." },
      { objective: "Client acquisition", how: "/start offers two equal choices at the top, then a short two-step request that saves the lead before the calendar embed." },
    ],
  },
  {
    id: "c",
    name: "C. Guided Advisor",
    tagline: "The site runs the discovery call.",
    look: "Bright white and warm grey, navy text and rounded friendly type. Coral appears only on actions and progress.",
    trust: "The site works out the buyer's fit before it asks for anything. You choose your industry and the page rebuilds around it, then a short assessment ends in a one-page plan you keep without giving contact details.",
    audience: "The buyer who wants to know whether it fits their business: an owner in construction, professional services or back-office work who wants a quick, personal read first.",
    path: "Pick an industry, take the fit assessment, get a personal plan, then book a free 30-minute call. The lead is saved at name and email, and the calendar embed follows.",
    hypothesis: "Buyers convert when the site works out their fit for them.",
    rows: [
      { objective: "Value proposition", how: "The hero asks what you do, then rewrites the value line, the image and the time sinks around your industry." },
      { objective: "Solution catalog", how: "/solutions starts from the problem you have, and each industry page lists what we would build first." },
      { objective: "Interactive AI demos", how: "A demo sits inside each industry page and a matching one appears in your assessment result." },
      { objective: "Industry solutions", how: "Industry pages are the core of the design: typical time sinks, what we would build first, one relevant build, a demo, and answers to common questions." },
      { objective: "Portfolio and case studies", how: "/work lists labelled placeholder cards for projects, and each industry page holds a matching slot." },
      { objective: "ROI calculator", how: "/roi works in hours, and your assessment plan carries a matching estimate." },
      { objective: "Consulting methodology", how: "/approach shows five stages, what we hold ourselves to, and the security and data block." },
      { objective: "Credibility", how: "/experts introduces the people who would do the work and shows how we build." },
      { objective: "Insights center", how: "/insights lists what we have written, and industry pages point to what is relevant to you." },
      { objective: "Client acquisition", how: "Assessment, plan, then a two-step booking form that saves the lead before the calendar embed. /book is the direct route." },
    ],
  },
];

export const testPlan = {
  title: "How the three designs will be tested",
  lede: "Visitors are assigned to one design at random and stay on it. The test compares what people do, not what they say.",
  primary: { label: "Primary metric", text: "Lead submitted per unique visitor." },
  secondary: { label: "Secondary metric", text: "Call requested or booked per visitor." },
  diagnostics: "Tool engagement (demo starts, chip taps, calculator use) is reported but not counted toward the decision. A demo click is far cheaper than a form, so counting both would favour the designs with the most to click.",
  guardrails: "Guardrails: bounce rate, mobile load time and error events.",
  equalised: [
    "The same six answers to the common questions (new firm, failure, staff replacement, cost, timeline, ownership).",
    "The same data and security block.",
    "The same 30-minute free first call and the same booking calendar.",
    "The same point where a lead is saved: after name and email.",
  ],
  run: "Run for at least four whole weeks and decide on the pre-agreed metric, with no early stop. A short A/A check first confirms visitors split roughly evenly and events arrive for every design.",
  traffic: "At a 2% lead rate, detecting a 50% lift needs about 3,800 visitors per design, and a 20% lift about 21,100. If traffic is thin, run C against A first, where the gap between hypotheses is largest and both suit the audience, and hold B for a technical-audience channel.",
  qualitative: "Add five moderated sessions per design with target buyers: what does BMTech do after five seconds, and would you book a call, and why or why not?",
};
