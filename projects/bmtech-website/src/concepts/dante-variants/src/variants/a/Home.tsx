import { FirstConversation } from "../../shared-ui";
import { buyer } from "./ui";
import { useId, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { track } from "../../analytics";
import {
  approach, faq, industries, insights, principles, proofStats, solutions, team, work, verifiedFacts,
  demoLabel,
} from "../../content";
import type { Industry, RoiPreset, WorkItem } from "../../content";
import { computeRoi, formatWhole, formatHourRange } from "../../engines/roi";
import { Example, Placeholder } from "../../shared-ui/Placeholder";
import { useMapper } from "../../shared-ui/useMapper";
import { useScrollDepth } from "../../shared-ui/useScrollDepth";
import { setPendingRoiPreset } from "../../shared-ui/store";
import { MIN_NEED_CHARS, MESSAGES } from "../../engines/intake";
import { useTitle } from "./hooks";
import { HERO_ART, IndustryArt } from "./art";

const brand = `${import.meta.env.BASE_URL}brand/`;
const pad = (n: number) => String(n).padStart(2, "0");

function Section({ id, n, title, intro, children, tone }: { id: string; n: number; title: string; intro?: ReactNode; children: ReactNode; tone?: "plain" | "warm" }) {
  const hid = `${id}-title`;
  return (
    <section id={id} aria-labelledby={hid} className={`a-section${tone === "warm" ? " a-section-warm" : ""}`}>
      <div className="a-container">
        <header className="a-section-head">
          <h2 id={hid} className="a-h2">{title}</h2>
          {intro ? <p className="a-section-intro">{intro}</p> : null}
        </header>
        {children}
      </div>
    </section>
  );
}

/* 1 Hero memo */
function Hero() {
  return (
    <section className="a-hero" data-a-hero aria-label="Introduction">
      <div className="a-container a-hero-grid">
        <div className="a-hero-copy">
          <h1 className="a-h1" data-testid="a-hero-h1">AI agents that take the repetitive work off your team, one process at a time.</h1>
          <p className="a-lede">We start with one process, agree one number to improve, and hand you a system you own. Every figure on this site is either yours or checkable.</p>
          <div className="a-cta-row">
            <Link to="/contact" className="a-btn a-btn-primary a-btn-lg" data-testid="a-hero-book" data-cta="book_teardown" data-cta-location="hero">Book a teardown</Link>
            <Link to="/roi" className="a-btn a-btn-ghost a-btn-lg" data-testid="a-hero-roi" data-cta="work_out_hours" data-cta-location="hero">Work out your hours saved</Link>
            <FirstConversation className="a-first a-first-row" />
          </div>
          <p className="a-note">Hero copy: <Placeholder id="PH-11" /></p>
        </div>
        <figure className="a-hero-fig">
          <div className="a-frame">
            <img src={HERO_ART.src} width={960} height={720} alt={HERO_ART.alt} fetchPriority="high" />
          </div>
          <figcaption>One process, mapped step by step, with a person checking the result.</figcaption>
        </figure>
      </div>
      <div className="a-container">
        <ul className="a-facts" aria-label="How we work">
          {["Start with one process", "Agree one number", "You own the result"].map((f, i) => (
            <li key={f}><span className="a-facts-num">{pad(i + 1)}</span>{f}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* 2 What we build */
function Build() {
  return (
    <Section id="build" n={1} title="What we build" intro="Six kinds of system. Each one keeps a person in charge of anything that cannot be undone.">
      <ol className="a-ledger">
        {solutions.map((s, i) => (
          <li key={s.slug}>
            <Link to={`/solutions/${s.slug}`} className="a-ledger-row" data-testid={`a-sol-row-${s.slug}`} aria-label={`${s.name}: see the build`}>
              <span className="a-ledger-num">{pad(i + 1)}</span>
              <span className="a-ledger-body">
                <span className="a-ledger-name">{s.name}</span>
                <span className="a-ledger-sum">{s.summary}</span>
              </span>
              <span className="a-ledger-go">See the build <span aria-hidden="true">→</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* 3 Proof */
function ProofItem({ w }: { w: WorkItem }) {
  return (
    <article className="a-proof">
      <h3 className="a-h3"><Placeholder id={w.placeholder} /></h3>
      <p className="a-proof-sum">{w.summary}</p>
    </article>
  );
}

function Proof() {
  return (
    <Section id="proof" n={2} tone="warm" title="Projects you will be able to inspect." intro="Project details will be added once they are approved. No client names, because none exist yet.">
      <ul className="a-stats" aria-label="Figures">
        {proofStats.map((s) => (
          <li key={s.id}><span className="a-stat-val"><Placeholder id={s.placeholder} /></span><span className="a-stat-label">{s.label}</span></li>
        ))}
      </ul>
      <div className="a-proof-grid">{work.map((w) => <ProofItem key={w.slug} w={w} />)}</div>
    </Section>
  );
}

/* 4 Mapper + compact ROI */
function Mapper() {
  const m = useMapper();
  const roi = m.pattern ? computeRoi({ people: m.pattern.roiPreset.people, hoursPerWeek: m.pattern.roiPreset.hours, automationShare: m.pattern.roiPreset.share }) : null;
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = m.patterns[(i + d + m.patterns.length) % m.patterns.length];
    m.select(next.id);
    document.querySelector<HTMLElement>(`[data-pattern-id="${next.id}"]`)?.focus();
  };
  const handOff = () => {
    if (!m.pattern) return;
    const p = m.pattern.roiPreset;
    const preset: RoiPreset = { ...p };
    setPendingRoiPreset(preset);
  };
  return (
    <Section id="mapper" n={3} title="Map one process, then size the hours" intro="Pick the pattern closest to the work your team repeats. The steps show what an agent does and where a person stays in charge.">
      <div className="a-mapper">
        <div role="radiogroup" aria-label="Process pattern" className="a-patterns">
          {m.patterns.map((p, i) => {
            const checked = m.patternId === p.id;
            return (
              <button key={p.id} type="button" role="radio" aria-checked={checked} data-pattern-id={p.id}
                tabIndex={checked || (!m.patternId && i === 0) ? 0 : -1}
                className="a-pattern" data-testid={`map-pattern-${i + 1}`} onClick={() => m.select(p.id)} onKeyDown={(e) => onKey(e, i)}>
                <span className="a-ledger-num">{pad(i + 1)}</span>{p.name}
              </button>
            );
          })}
        </div>
        <div className="a-mapper-out" aria-live="polite">
          {m.pattern && roi ? (
            <>
              <h3 className="a-h4">{m.pattern.name}</h3>
              <p className="a-mapper-body">{m.pattern.body}</p>
              <ol className="a-steps">
                {m.steps.map((s) => (
                  <li key={s.label}>
                    <span className="a-step-state">{s.state === "person" ? "Person" : "Agent"}</span>
                    <span data-testid="map-step" data-state={s.state === "person" ? "human" : "automated"}>{s.label}</span>
                  </li>
                ))}
              </ol>
              <dl className="a-roi">
                <div><dt>Hours on this work each year</dt><dd data-testid="map-annual-hours">{formatWhole(roi.annualHours)}</dd></div>
                <div><dt>Hours back each year</dt><dd data-testid="map-recovered-hours">{formatHourRange(roi.recoveredHours)}</dd></div>
              </dl>
              <p className="a-note"><Example label="Example">{m.pattern.roiPreset.people} people, {m.pattern.roiPreset.hours} h per person per week, {m.pattern.roiPreset.share}% automatable.</Example> {buyer(demoLabel)}</p>
            </>
          ) : (
            <p className="a-mapper-empty">Choose a pattern to see its four steps and a rough count of hours saved each year.</p>
          )}
          <Link to="/roi" className="a-btn a-btn-ghost" data-testid="map-to-roi" onClick={handOff} data-cta="open_calculator" data-cta-location="mapper">Open the full calculator</Link>
        </div>
      </div>
    </Section>
  );
}

/* 5 Approach */
function Approach() {
  return (
    <Section id="approach" n={4} tone="warm" title="Five stages, in writing" intro="You see the result and how it will be tested before anything is built.">
      <ol className="a-timeline">
        {approach.map((s) => (
          <li key={s.id}>
            <span className="a-tick" aria-hidden="true" />
            <span className="a-stage-num">Stage {s.n}</span>
            <h3 className="a-h4">{s.title}</h3>
            <p>{s.summary}</p>
            {s.placeholders?.length ? <p className="a-note">Typical length: <Placeholder id={s.placeholders[0]} /></p> : null}
          </li>
        ))}
      </ol>
      <div className="a-handover">
        <figure className="a-handover-fig">
          <img src={`${brand}bmtech-system-handover.webp`} width={1536} height={1024} loading="lazy" alt="Paper-craft illustration: an open folder holding workflow cards and a key." />
        </figure>
        <div>
          <h3 className="a-h3">What stays true at handover</h3>
          <ul className="a-principles">{principles.map((p) => <li key={p}>{p}</li>)}</ul>
          <Link to="/approach" className="a-link" data-nav="/approach">Read the full approach <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </Section>
  );
}

/* 6 Industries */
function Industries() {
  const list = industries.filter((i): i is Industry => i.slug !== "other");
  return (
    <Section id="industries" n={5} title="Where the work tends to pile up" intro="Common patterns we see in small firms. They are starting points for a conversation, not client facts.">
      <ul className="a-ind-grid">
        {list.map((ind) => (
          <li key={ind.slug}>
            <Link to={`/industries/${ind.slug}`} className="a-ind" data-testid={`a-ind-${ind.slug}`} aria-label={`${ind.name}: see common time sinks`}>
              <IndustryArt slug={ind.slug} />
              <span className="a-h4">{ind.name}</span>
              <ul className="a-sinks">{ind.timeSinks.map((t) => <li key={t}>{t}</li>)}</ul>
              <span className="a-ledger-go">See this industry <span aria-hidden="true">→</span></span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="a-note"><Example label="Example">Time sinks are common patterns, not client facts.</Example></p>
    </Section>
  );
}

/* 7 Team */
function Team() {
  return (
    <Section id="team" n={6} tone="warm" title="Three people, named" intro={<>Titles and bios are drafts: <Placeholder id="PH-10" />. Headshots: <Placeholder id="PH-02" />.</>}>
      <ul className="a-team">
        {team.map((p) => (
          <li key={p.id} className="a-person">
            <span className="a-mono" aria-hidden="true">{p.initials}</span>
            <h3 className="a-h4">{p.name}</h3>
            <p className="a-person-title">{p.title}</p>
            <p>{p.bio}</p>
            {p.links.map((l) => l.href
              ? <a key={l.label} className="a-link" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
              : <span key={l.label} className="a-note">{l.label}: <Placeholder id={l.placeholder ?? "PH-03"} /></span>)}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* 8 Insights */
const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

function Insights() {
  const latest = insights.filter((i) => i.status === "published").slice(0, 3);
  return (
    <Section id="insights" n={7} title="Latest from the portal" intro={`${verifiedFacts.portalPages} public pages of engineering notes, written as we build.`}>
      <ul className="a-ins">
        {latest.map((i) => (
          <li key={i.slug}>
            <a href={i.href} target="_blank" rel="noopener noreferrer" className="a-ins-row" onClick={() => track("insight_open", { slug: i.slug })}>
              <span className="a-ins-date">{fmtDate(i.date)}</span>
              <span className="a-ins-body">
                <span className="a-ledger-name">{i.title}</span>
                <span className="a-ledger-sum">{i.summary}</span>
              </span>
              <span className="a-ledger-go">Read on the portal <span aria-hidden="true">→</span></span>
            </a>
          </li>
        ))}
      </ul>
      <p><Link to="/insights" className="a-link" data-nav="/insights">All insights <span aria-hidden="true">→</span></Link></p>
    </Section>
  );
}

/* 9 FAQ */
function Faq() {
  const [open, setOpen] = useState(-1);
  return (
    <Section id="faq" n={8} title="Questions we get asked">
      <section className="a-faq" data-testid="faq-block">
        {faq.map((f, i) => (
          <article key={f.id} className="a-faq-item" data-testid={`faq-item-${f.id}`}>
            <h3 className="a-faq-h">
              <button type="button" className="a-faq-q" data-testid={`a-faq-${i + 1}`} aria-expanded={open === i} aria-controls={`a-faq-ans-${i}`} onClick={() => setOpen(open === i ? -1 : i)}>
                <span>{f.q}</span><span className="a-faq-icon" aria-hidden="true">{open === i ? "−" : "+"}</span>
              </button>
            </h3>
            <div id={`a-faq-ans-${i}`} className="a-faq-a" hidden={open !== i}>
              {f.a.map((para, k) => <p key={k}>{para}</p>)}
            </div>
          </article>
        ))}
      </section>
    </Section>
  );
}

/* 10 Final CTA with intake step 1 */
function Final() {
  const nav = useNavigate();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const eid = useId();
  const go = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < MIN_NEED_CHARS) { setErr(MESSAGES.text); document.getElementById(eid)?.focus(); return; }
    nav("/contact", { state: { need: text.trim() } });
  };
  return (
    <section id="start" aria-labelledby="start-title" className="a-section a-final">
      <div className="a-container a-final-grid">
        <div>
          <h2 id="start-title" className="a-h2">Tell us what is eating your team's time.</h2>
          <p className="a-lede">One sentence is enough. You can add your details on the next screen, and book a working session after that.</p>
        </div>
        <form onSubmit={go} noValidate className="a-final-form">
          <label htmlFor={eid} className="a-label">What's eating your team's time?</label>
          <textarea id={eid} data-testid="a-final-need" rows={3} value={text} className="a-field" aria-invalid={!!err} aria-describedby={err ? `${eid}-err` : undefined}
            onChange={(e) => { setText(e.target.value); setErr(""); }} />
          {err ? <p id={`${eid}-err`} role="alert" className="a-error">{err}</p> : null}
          <div className="a-cta-row">
            <button type="submit" className="a-btn a-btn-primary" data-testid="a-final-continue">Continue</button>
            <Link to="/contact" className="a-link" data-cta="book_teardown" data-cta-location="final">Book a teardown</Link>
          </div>
        </form>
      </div>
    </section>
  );
}

export default function Home() {
  useTitle("BMTech");
  useScrollDepth();
  return (
    <main id="main" tabIndex={-1} className="a-main">
      <Hero />
      <Build />
      <Proof />
      <Mapper />
      <Approach />
      <Industries />
      <Team />
      <Insights />
      <Faq />
      <Final />
    </main>
  );
}
