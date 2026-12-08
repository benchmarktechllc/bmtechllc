import { SecurityBlock } from "../../shared-ui";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { track } from "../../analytics";
import {
  approach, company, faq, ORG_URL, industries, insights, insightAuthor, PORTAL_ORIGIN, security, solutionBySlug, solutions, team, work,
} from "../../content";
import type { Industry, Insight, Solution } from "../../content";
import { showPlaceholders, Example, Placeholder } from "../../shared-ui/Placeholder";
import { roiPresetFor } from "./roiPresets";
import { setPendingRoiPreset } from "../../shared-ui/store";
import { scrollToAnchor } from "../../shared-ui/util";
import { mapperById } from "../../engines/mapper";
import { IndustryArt } from "./art";
import { AskDemo, ExtractDemo, MapperDemo, TriageDemo } from "./demos";
import { NotFound } from "./NotFound";
import { Block, EndCta, fmtDate, Page, pad, buyer } from "./ui";

const PUBLIC_INDUSTRIES = industries.filter((i): i is Industry => i.slug !== "other");

/* ---------------------------------------------------------------- Solutions */

const DEMO_ANCHOR: Record<string, string> = { triage: "triage", ask: "ask", extract: "extract", mapper: "mapper" };
const labLink = (s: Solution) => (s.demo ? `/lab#${DEMO_ANCHOR[s.demo]}` : "/lab");
const bestFor = (s: Solution) => PUBLIC_INDUSTRIES.filter((i) => i.recommendedSolutions.includes(s.slug));

export function Solutions() {
  return (
    <Page title="Solutions" lede="Six kinds of system. Each keeps a person in charge of anything that cannot be undone. The first step for every one of them is the same: a teardown of one process.">
      <ol className="a-table" aria-label="Solutions">
        <li className="a-table-head" aria-hidden="true"><span>No.</span><span>Solution</span><span>Best for</span><span>Proof</span><span /></li>
        {solutions.map((s, i) => (
          <li key={s.slug} className="a-table-row" id={`solution-${s.slug}`}>
            <span className="a-ledger-num">{pad(i + 1)}</span>
            <span className="a-ledger-body">
              <Link to={`/solutions/${s.slug}`} className="a-ledger-name a-plain" data-nav={`/solutions/${s.slug}`}>{s.name}</Link>
              <span className="a-ledger-sum">{s.summary}</span>
            </span>
            <span className="a-cell"><span className="a-cell-label">Best for</span>{bestFor(s).map((b) => b.name).join(", ") || "Any of the three industries"}</span>
            <span className="a-cell"><span className="a-cell-label">Proof</span><span>{s.proof.label} <Placeholder id="PH-16" /></span></span>
            <span className="a-cell a-cell-go">
              <Link to={labLink(s)} className="a-btn a-btn-ghost" data-testid={`a-sol-try-${s.slug}`} data-cta="try_demo" data-cta-location="solutions" aria-label={`Try it: ${s.name}`}>{s.demo ? "Try it" : "See the lab"}</Link>
            </span>
          </li>
        ))}
      </ol>
      <EndCta />
    </Page>
  );
}

/** Solution -> the mapper pattern whose four steps describe it. Others fall back to the solution summary. */
const STEP_PATTERN: Partial<Record<string, string>> = {
  "intake-triage": "intake", "knowledge-assistant": "triage", "document-intelligence": "documents", "ops-dashboards": "reporting",
};

function SolutionDemo({ slug }: { slug: string }) {
  switch (slug) {
    case "intake-triage": return <TriageDemo />;
    case "knowledge-assistant": return <AskDemo />;
    case "document-intelligence": return <ExtractDemo />;
    case "build-handover": return <MapperDemo />;
    default: return null;
  }
}

export function SolutionDetail() {
  const { slug = "" } = useParams();
  const s = solutionBySlug(slug);
  if (!s) return <NotFound />;
  const pattern = STEP_PATTERN[s.slug] ? mapperById(STEP_PATTERN[s.slug]!) : undefined;
  const humans = security.filter((x) => x.id === "human-decisions" || x.id === "unclear-cases");
  const related = bestFor(s);
  return (
    <Page title={s.name} lede={s.summary}>
      <Block id="problem" title="The problem it addresses">
        <p className="a-prose">{s.problem ?? s.summary}</p>
      </Block>
      <Block id="does" title="What the agent does" intro={pattern ? `Example pattern: ${pattern.name}.` : undefined}>
        {pattern ? (
          <ol className="a-steps a-steps-wide">
            {pattern.steps.map((st) => (
              <li key={st.label}><span className="a-step-state">{st.state === "person" ? "Person" : "Agent"}</span><span>{st.label}</span></li>
            ))}
          </ol>
        ) : (
          <p className="a-prose">{s.how ?? s.summary}</p>
        )}
      </Block>
      <Block id="person" title="Where a person stays in charge">
        <ul className="a-principles">{humans.map((h) => <li key={h.id} id={`security-${h.id}`}><strong>{h.title}.</strong> <span className="a-muted">{h.body}</span></li>)}</ul>
      </Block>
      <Block id="proof" title="Proof">
        <p className="a-prose">{s.proof.label} <Placeholder id="PH-16" /></p>
      </Block>
      {s.demo ? (
        <Block id="try" title="Try it" intro="Runs in your browser on example data.">
          <SolutionDemo slug={s.slug} />
        </Block>
      ) : null}
      {related.length ? (
        <Block id="industries" title="Related industries">
          <ul className="a-principles">
            {related.map((i) => <li key={i.slug}><Link to={`/industries/${i.slug}`} className="a-link" data-nav={`/industries/${i.slug}`}>{i.name} <span aria-hidden="true">→</span></Link></li>)}
          </ul>
        </Block>
      ) : null}
      <EndCta testid="a-sol-cta" />
    </Page>
  );
}

/* ---------------------------------------------------------------- Industries */

export function Industries() {
  return (
    <Page title="Industries" lede="Where the work tends to pile up in small firms. These are common patterns and starting points for a conversation, not client facts.">
      <ul className="a-ind-grid">
        {PUBLIC_INDUSTRIES.map((ind) => (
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
      <EndCta />
    </Page>
  );
}

export function IndustryDetail() {
  const { slug = "" } = useParams();
  const nav = useNavigate();
  const ind = PUBLIC_INDUSTRIES.find((i) => i.slug === slug);
  if (!ind) return <NotFound />;
  const p = roiPresetFor(ind);
  const load = () => {
    setPendingRoiPreset(p);
    track("industry_select", { industry: ind.slug });
    nav("/roi");
  };
  return (
    <Page title={ind.name} lede={ind.lede}>
      <div className="a-ind-hero">
        <IndustryArt slug={ind.slug} decorative={false} eager />
        <p className="a-note">Drawn illustration. No client work is shown on this page.</p>
      </div>
      <Block id="sinks" title="Common time sinks">
        <ol className="a-ledger">
          {ind.timeSinks.map((t, i) => (
            <li key={t} className="a-ledger-static"><span className="a-ledger-num">{pad(i + 1)}</span><span className="a-ledger-name">{t}</span></li>
          ))}
        </ol>
        <p className="a-note"><Example label="Example">Common patterns, not client facts.</Example></p>
      </Block>
      <Block id="solutions" title="Recommended solutions">
        <ol className="a-ledger">
          {ind.recommendedSolutions.map((sl, i) => {
            const s = solutionBySlug(sl);
            return s ? (
              <li key={sl}>
                <Link to={`/solutions/${sl}`} className="a-ledger-row" data-nav={`/solutions/${sl}`}>
                  <span className="a-ledger-num">{pad(i + 1)}</span>
                  <span className="a-ledger-body"><span className="a-ledger-name">{s.name}</span><span className="a-ledger-sum">{s.summary}</span></span>
                  <span className="a-ledger-go">See the build <span aria-hidden="true">→</span></span>
                </Link>
              </li>
            ) : null;
          })}
        </ol>
      </Block>
      <Block id="numbers" title="Start from a rough estimate" intro="The calculator reports hours, not money. Load this starting point and change it to match your team.">
        <p className="a-prose"><Example label="Example">{p.people} people, {p.hours} hours each per week, {p.share}% automatable.</Example></p>
        <div className="a-cta-row">
          <button type="button" className="a-btn a-btn-primary" data-testid="a-ind-load-roi" onClick={load}>Load these numbers into the calculator</button>
        </div>
      </Block>
      <Block id="reading" title="Related reading">
        <p className="a-prose"><Link to="/insights" className="a-link" data-nav="/insights">Notes from our portal <span aria-hidden="true">→</span></Link></p>
      </Block>
      <EndCta />
    </Page>
  );
}

/* ---------------------------------------------------------------- Work */

export function Work() {
  return (
    <Page title="Work" lede="Projects will be listed here once they are approved. No client names, because none exist yet.">
      <ol className="a-worklist">
        {work.map((w, i) => (
          <li key={w.slug} className="a-workrow" id={`work-${w.slug}`}>
            <div className="a-workrow-head">
              <span className="a-ledger-num">{i + 1}</span>
            </div>
            <div className="a-workrow-body">
              <h2 className="a-h3"><Placeholder id={w.placeholder} /></h2>
              <p className="a-muted">{w.summary}</p>
            </div>
          </li>
        ))}
      </ol>
      <EndCta />
    </Page>
  );
}

/* ---------------------------------------------------------------- Lab */

export function Lab() {
  useEffect(() => {
    const id = window.location.hash.replace(/^#/, "");
    if (id) window.setTimeout(() => scrollToAnchor(id), 0);
  }, []);
  return (
    <Page title="Lab" lede="Four demos that run in your browser. Each one says what is simulated. Nothing you type leaves this page.">
      <div className="a-lab">
        <AskDemo />
        <TriageDemo />
        <ExtractDemo />
        <MapperDemo />
      </div>
    </Page>
  );
}

/* ---------------------------------------------------------------- Approach */

export function Approach() {
  const fails = faq.find((f) => f.id === "fails");
  const stageNote = (id: string) => (id === "handover" ? "Support is month to month and optional." : null);
  return (
    <Page title="Approach" lede="Five stages, in writing. You see the result and how it will be tested before anything is built.">
      <ol className="a-stages">
        {approach.map((s) => (
          <li key={s.id} id={`approach-${s.id}`} className="a-stage">
            <div className="a-stage-side"><span className="a-stage-num">Stage {s.n}</span></div>
            <div className="a-stage-main">
              <h2 className="a-h3">{s.title}</h2>
              <p className="a-prose">{s.summary}</p>
              <p className="a-note">Typical length: <Placeholder id={s.placeholders?.[0] ?? "PH-14"} />{stageNote(s.id) ? ` · ${stageNote(s.id)}` : ""}</p>
            </div>
          </li>
        ))}
      </ol>
      {fails ? (
        <Block id="need" title="What we need from you">
          <p className="a-prose">{fails.a[1]}</p>
        </Block>
      ) : null}
      <Block id="ownership" title="Ownership and your data" intro="What stays true at handover.">
        <div className="a-handover-simple">
          <figure className="a-handover-fig">
            <img src={`${import.meta.env.BASE_URL}brand/bmtech-system-handover.webp`} width={1536} height={1024} loading="lazy" alt="Paper-craft illustration: an open folder holding workflow cards and a key." />
          </figure>
          <SecurityBlock className="a-secblock" />
        </div>
      </Block>
      <section className="a-endcta" aria-label="Next step">
        <p className="a-h3">Ready to look at one process?</p>
        <Link to="/contact" className="a-btn a-btn-primary a-btn-lg" data-testid="a-appr-book" data-cta="book_teardown" data-cta-location="approach">Book a teardown</Link>
      </section>
    </Page>
  );
}

/* ---------------------------------------------------------------- About */

export function About() {
  const used = ["Anthropic (Claude Agent SDK)", "OpenAI (embeddings)", "PostgreSQL", "GitHub"];
  return (
    <Page title="About" lede={company.blurb}>
      <Block id="team" title="Three people, named" intro={<>Titles and bios are drafts: <Placeholder id="PH-10" />. Headshots: <Placeholder id="PH-02" />.</>}>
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
      </Block>
      <Block id="stack" title="Stack and partners we use" intro="Plain names of the tools we use. No logos, and no partnership is implied.">
        <ul className="a-chiplist">{used.map((u) => <li key={u} className="a-stack">{u}</li>)}</ul>
      </Block>
      <Block id="open" title="Open source">
        <p className="a-prose">Our repositories are public.</p>
        <p><a className="a-link" href={ORG_URL} target="_blank" rel="noopener noreferrer" data-testid="a-about-github">GitHub</a></p>
      </Block>
      <EndCta />
    </Page>
  );
}

/* ---------------------------------------------------------------- Insights */

/** Local adapter: the shared content carries a portal section, not tags. Tags are derived from it, never invented. */
export function insightTags(i: Insight): string[] {
  const tags: string[] = [];
  const text = `${i.title} ${i.summary}`;
  if (["reference", "playbooks", "methodology"].includes(i.section) || /\b(embedding|security guide|lifecycle)/i.test(text)) tags.push("engineering");
  if (/agent|claude|prompt injection|forward deployed/i.test(text)) tags.push("agents");
  if (i.section === "guide") tags.push("guides");
  return tags;
}

const TAGS = ["all", "engineering", "agents", "guides"] as const;
const TAG_LABEL: Record<(typeof TAGS)[number], string> = { all: "all", engineering: "engineering", agents: "agents", guides: "portal guides" };

export function Insights() {
  const [tag, setTag] = useState<(typeof TAGS)[number]>("all");
  const list = insights.filter((i) => i.status === "published"); // drafts are never public
  const tabs = TAGS.filter((t) => t === "all" || list.some((i) => insightTags(i).includes(t))); // no empty tabs
  const shown = list.filter((i) => tag === "all" || insightTags(i).includes(tag));
  return (
    <Page title="Insights" lede={`${list.length} public portal pages of engineering notes, written as we build. They open on the portal.`}>
      <div role="tablist" aria-label="Filter by topic" className="a-tabs">
        {tabs.map((t) => (
          <button key={t} type="button" role="tab" id={`ins-tab-${t}`} aria-selected={tag === t} aria-controls="ins-panel" className="a-tab" data-testid={`a-ins-tag-${t}`} onClick={() => setTag(t)}>{TAG_LABEL[t]}</button>
        ))}
      </div>
      <div id="ins-panel" role="tabpanel" aria-labelledby={`ins-tab-${tag}`}>
        {shown.length ? (
          <ul className="a-ins" aria-label="Articles">
            {shown.map((i) => (
              <li key={i.slug} data-testid="a-ins-item" data-tags={insightTags(i).join(" ")}>
                <a href={i.href} target="_blank" rel="noopener noreferrer" className="a-ins-row" onClick={() => track("insight_open", { slug: i.slug })}>
                  <span className="a-ins-date">{fmtDate(i.date)}</span>
                  <span className="a-ins-body">
                    <span className="a-ledger-name">{i.title}{i.status === "draft" ? <span className="a-draft">Draft</span> : null}</span>
                    <span className="a-ledger-sum">{i.summary}</span>
                    <span className="a-note">{insightAuthor(i.owner)}</span>
                  </span>
                  <span className="a-ledger-go">Read on the portal <span aria-hidden="true">→</span></span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="a-mapper-empty">Nothing is tagged "{tag}" yet.</p>}
      </div>
      <p className="a-note">Portal: <a className="a-link a-link-inline" href={`${PORTAL_ORIGIN}/bmtechllc/portal/`} target="_blank" rel="noopener noreferrer">all pages</a></p>
    </Page>
  );
}

export function InsightDetail() {
  const { slug = "" } = useParams();
  const i = insights.find((x) => x.slug === slug);
  if (!i) return <NotFound />;
  return (
    <Page title={i.title} lede={i.summary}>
      <p className="a-note">{fmtDate(i.date)} · {insightAuthor(i.owner)}{i.status === "draft" ? " · Draft" : ""}</p>
      <p><a className="a-btn a-btn-primary" href={i.href} target="_blank" rel="noopener noreferrer" onClick={() => track("insight_open", { slug: i.slug })}>Read on the portal</a></p>
      <p><Link to="/insights" className="a-link" data-nav="/insights"><span aria-hidden="true">←</span> All insights</Link></p>
      <EndCta />
    </Page>
  );
}
