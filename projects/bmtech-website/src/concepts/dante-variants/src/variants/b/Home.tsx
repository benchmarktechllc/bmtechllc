import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { approach, industries, latestPublished, insightAuthor, solutions, team, work, type Solution } from "../../content";
import { DataNote, Example, FaqBlock, FirstConversation, Placeholder, useScrollDepth } from "../../shared-ui";
import { bounds, computeRoi, defaultRoiInputs, formatRoi, workingWeeks } from "../../engines/roi";
import { HeroDemo } from "./Demos";
import Drawer from "./Drawer";
import { useTitle } from "./Stub";
import { plain } from "./ui";
import { handoverPhoto, heroPhoto, industryArt } from "./art";

const CAPABILITIES = [
  { id: "triage", line: "Reads inbound messages, sorts them by type and urgency, and holds the irreversible step for a person.", demo: "Triage tab" },
  { id: "ask", line: "Answers from your documents with the section it came from, or says it can't find an answer.", demo: "Document Q&A tab" },
  { id: "extract", line: "Pulls fields from invoices, matches them to the order, and queues the exceptions.", demo: "Extract tab" },
] as const;

const GATES = [
  { stage: 4, label: "tests" },
  { stage: 4, label: "automated gates" },
  { stage: 4, label: "human approval" },
];

const fmtDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

function SectionHead({ id, n, title, lede }: { id: string; n: string; title: string; lede?: string }) {
  return (
    <header className="b-sechead">
      <h2 id={id} className="b-h2">{title}</h2>
      {lede ? <p className="b-lede">{lede}</p> : null}
    </header>
  );
}

function Hero() {
  return (
    <section className="b-hero b-wrap" aria-labelledby="b-h1">
      <div className="b-hero-copy">
        <h1 id="b-h1" className="b-h1">We build AI agents that do real work, and keep a person in charge.</h1>
        <p className="b-lede">
          Pick a message, a question or an invoice and watch an agent handle it, right here. Nothing leaves your browser, and every result is the same each time.
        </p>
        <div className="b-hero-cta">
          <Link to="/start?skip=assessment" className="b-btn b-btn-hero" data-testid="b-hero-start" data-cta="tell_us" data-cta-location="hero">Tell us about a process</Link>
          <Link to="/start" className="b-link b-link-quiet" data-testid="b-hero-fit" data-cta="check_fit" data-cta-location="hero">Check fit first (2 min)</Link>
        </div>
        <FirstConversation className="b-first" />
        <p className="b-mono b-muted b-hero-note"><Placeholder id="PH-11">Hero copy drafted, needs approval</Placeholder></p>
        <figure className="b-frame b-hero-photo">
          <img src={heroPhoto.src} width={heroPhoto.width} height={heroPhoto.height} alt={heroPhoto.alt} fetchPriority="high" />
        </figure>
      </div>
      <div className="b-hero-demo">
        <HeroDemo />
        <div className="b-hero-chips">
          <p className="b-chips" aria-label="How the demo runs">
            <span className="b-chip">Runs in your browser</span>
            <span className="b-chip" data-testid="b-demo-chip">Sample data, nothing is sent</span>
          </p>
          <DataNote className="b-data" />
        </div>
      </div>
    </section>
  );
}

function Capabilities() {
  return (
    <section className="b-section b-wrap" aria-labelledby="b-cap">
      <SectionHead id="b-cap" n="" title="Three jobs we build" />
      <ul className="b-cap-list">
        {CAPABILITIES.map((c) => (
          <li key={c.id} className="b-cap">
            <p>{c.line}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SolutionsGrid({ onTry }: { onTry: (s: Solution, el: HTMLButtonElement) => void }) {
  return (
    <section className="b-section b-wrap" aria-labelledby="b-sol">
      <SectionHead id="b-sol" n="" title="Six things we build" lede="Open any card to run its demo in a panel without leaving this page." />
      <ul className="b-sol-grid">
        {solutions.map((s, i) => (
          <li key={s.slug} className="b-panel b-sol">
            <p className="b-mono b-muted">{String(i + 1).padStart(2, "0")}</p>
            <h3 className="b-h4">{s.name}</h3>
            <p className="b-muted b-sol-sum">{s.summary}</p>
            <p className="b-muted b-sol-proof">Real build: {plain(s.proof.label)} <Placeholder id="PH-16" /></p>
            <div className="b-sol-actions">
              <button type="button" className="b-btn b-btn-ghost b-btn-sm" data-testid={`b-sol-try-${s.slug}`} aria-label={`Try it: ${s.name}`} onClick={(e) => onTry(s, e.currentTarget)}>Try it</button>
              <Link to={`/solutions/${s.slug}`} className="b-link b-link-sm">Details</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Shipped() {
  return (
    <section className="b-section b-wrap b-warm" aria-labelledby="b-ship">
      <SectionHead id="b-ship" n="" title="Our work" lede="Projects are added here once they are approved." />
      <ul className="b-ship-grid">
        {work.map((w) => (
          <li key={w.slug} className="b-ship">
            <h3 className="b-h4"><Placeholder id="PH-16" /></h3>
            <p className="b-muted">{plain(w.summary)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Industries() {
  const list = industries.filter((i) => i.slug !== "other");
  return (
    <section className="b-section b-wrap" aria-labelledby="b-ind">
      <SectionHead id="b-ind" n="" title="Where we work" lede="Three kinds of business where the back office eats the week." />
      <ul className="b-ind-grid">
        {list.map((i) => (
          <li key={i.slug} className="b-panel b-ind">
            <figure className="b-frame b-frame-wide"><img src={industryArt(i.slug).src} width={960} height={720} alt={industryArt(i.slug).alt} loading="lazy" /></figure>
            <h3 className="b-h4">{i.name}</h3>
            <p className="b-muted"><Example>common patterns</Example></p>
            <ul className="b-ind-list">
              {i.timeSinks.map((t) => <li key={t} className="b-mono">{t}</li>)}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Teaser() {
  const [people, setPeople] = useState(defaultRoiInputs.people);
  const [hours, setHours] = useState(defaultRoiInputs.hoursPerWeek);
  const out = useMemo(() => formatRoi(computeRoi({ ...defaultRoiInputs, people, hoursPerWeek: hours })), [people, hours]);
  return (
    <section className="b-section b-wrap" aria-labelledby="b-cost">
      <div className="b-teaser b-panel">
        <div>
          <SectionHead id="b-cost" n="" title="How many hours does one process take?" lede={`Two sliders over ${workingWeeks} working weeks. An example, not a quote.`} />
          <Link to="/roi" className="b-btn b-btn-ghost" data-testid="b-teaser-open" data-cta="open_console" data-cta-location="teaser">Open the full calculator</Link>
        </div>
        <div className="b-teaser-ctl">
          <label className="b-slider">
            <span className="b-slider-top"><span className="b-label b-mono">People</span><output className="b-mono" htmlFor="b-teaser-people">{people}</output></span>
            <input id="b-teaser-people" data-testid="b-teaser-people" type="range" aria-label="People" min={bounds.people.min} max={bounds.people.max} step={bounds.people.step} value={people} onChange={(e) => setPeople(Number(e.target.value))} />
          </label>
          <label className="b-slider">
            <span className="b-slider-top"><span className="b-label b-mono">Hours</span><output className="b-mono" htmlFor="b-teaser-hours">{hours}</output></span>
            <input id="b-teaser-hours" data-testid="b-teaser-hours" type="range" aria-label="Hours" min={bounds.hoursPerWeek.min} max={bounds.hoursPerWeek.max} step={bounds.hoursPerWeek.step} value={hours} onChange={(e) => setHours(Number(e.target.value))} />
          </label>
          <p className="b-mono b-muted">Hours per person per week</p>
          <p className="b-cost"><span className="b-mono b-muted">Annual hours</span> <strong className="b-cost-num" data-testid="b-teaser-annual-hours">{out.annualHours}</strong></p>
        </div>
      </div>
    </section>
  );
}

function Pipeline() {
  return (
    <section id="how-we-ship" className="b-section b-wrap" aria-labelledby="b-how">
      <SectionHead id="b-how" n="" title="Five stages, three checks" lede="A change moves forward only when its check passes." />
      <ol className="b-pipe">
        {approach.map((s) => (
          <li key={s.id} className="b-node">
            <span className="b-node-dot" aria-hidden="true" />
            <p className="b-node-id">Step {s.n}</p>
            <h3 className="b-h5">{s.title}</h3>
            <p className="b-muted b-node-sum">{s.summary}</p>
            {s.n === 4 ? (
              <p className="b-chips b-mono">
                {GATES.map((g) => <span key={g.label} className="b-chip b-gate">{g.label}</span>)}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Team() {
  return (
    <section className="b-section b-wrap b-warm" aria-labelledby="b-team">
      <SectionHead id="b-team" n="" title="Three people, one process at a time" />
      <ul className="b-team-grid">
        {team.map((m) => (
          <li key={m.id} className="b-person">
            <p className="b-mono b-mono-mark" aria-hidden="true">{m.initials}</p>
            <div>
              <h3 className="b-h5">{m.name}</h3>
              <p className="b-mono b-muted">{m.title} <Placeholder id={m.draftPlaceholder}>draft</Placeholder></p>
              <p className="b-muted b-bio">{m.bio}</p>
              <p className="b-mono b-links">
                {m.links.map((l) => l.href ? <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="b-link">{l.label}</a> : <Placeholder key={l.label} id={l.placeholder ?? "PH-03"} />)}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="b-mono b-muted">Headshots: <Placeholder id="PH-02" /></p>
    </section>
  );
}

function Feed() {
  const items = latestPublished(4);
  return (
    <section className="b-section b-wrap" aria-labelledby="b-ins">
      <SectionHead id="b-ins" n="" title="Latest from our portal" lede="Technical notes the team publishes on its public portal." />
      <ol className="b-feed">
        {items.map((i) => (
          <li key={i.slug} className="b-feed-row">
            <time className="b-mono b-muted" dateTime={i.date}>{fmtDate(i.date)}</time>
            <span className="b-mono b-chip">{i.section}</span>
            <div>
              <h3 className="b-h5"><a href={i.href} target="_blank" rel="noreferrer">{i.title}</a></h3>
              <p className="b-muted">{i.summary} <span className="b-mono">By {insightAuthor(i.owner)}</span></p>
            </div>
          </li>
        ))}
      </ol>
      <p><Link to="/insights" className="b-link">All insights</Link></p>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="b-band" aria-labelledby="b-final">
      <div className="b-wrap b-band-grid">
        <div className="b-final">
          <h2 id="b-final" className="b-h2">Start with one process</h2>
          <p className="b-lede">We agree one number before anything is built, and you own the system.</p>
          <p className="b-hero-cta"><Link to="/start?skip=assessment" className="b-btn b-btn-primary b-btn-lg" data-testid="b-final-start" data-cta="tell_us" data-cta-location="final">Tell us about a process</Link>{" "}<Link to="/start" className="b-link b-link-quiet" data-testid="b-final-fit" data-cta="check_fit" data-cta-location="final">Check fit first (2 min)</Link></p>
        </div>
        <figure className="b-frame b-frame-wide"><img src={handoverPhoto.src} width={handoverPhoto.width} height={handoverPhoto.height} alt={handoverPhoto.alt} loading="lazy" /></figure>
      </div>
    </section>
  );
}

export default function Home() {
  useTitle("BMTech | AI agents that do real work, with a person in charge");
  useScrollDepth();
  const [open, setOpen] = useState<Solution | null>(null);
  return (
    <main id="main" className="b-main">
      <Hero />
      <Capabilities />
      <SolutionsGrid onTry={(s) => setOpen(s)} />
      <Shipped />
      <Industries />
      <Teaser />
      <Pipeline />
      <Team />
      <Feed />
      <section className="b-section b-wrap" aria-labelledby="b-faq">
        <SectionHead id="b-faq" n="" title="Questions before you ask" />
        <FaqBlock className="b-faq" />
      </section>
      <FinalCta />
      {open ? <Drawer solution={open} onClose={() => setOpen(null)} /> : null}
    </main>
  );
}
