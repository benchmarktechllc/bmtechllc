import { useEffect } from "react";
import { loadInter, loadNewsreader } from "../shared-ui";
import { BRIEF_OBJECTIVES, research, researchIntro, showcaseTitle, showcaseVariants, testPlan } from "../content/showcase";
import type { ShowcaseVariant } from "../content/showcase";
import "./showcase.css";

const BASE = import.meta.env.BASE_URL;

function Card({ v }: { v: ShowcaseVariant }) {
  const shot = (kind: "desktop" | "phone", w: number, h: number, what: string) => (
    <img
      data-testid={`sc-shot-${v.id}-${kind}`}
      className={`sc-shot sc-shot-${kind}`}
      src={`${BASE}showcase/${v.id}-${kind}.webp`}
      width={w}
      height={h}
      loading="eager"
      alt={`${v.name} home page, ${what}`}
    />
  );
  return (
    <article className={`sc-card sc-v-${v.id}`} data-testid={`sc-card-${v.id}`}>
      <div className="sc-card-top">
        <div className="sc-card-copy">
          <span className="sc-chip" aria-hidden="true">{v.id.toUpperCase()}</span>
          <h2>{v.name} <span className="sc-tagline">{v.tagline}</span></h2>
          <p className="sc-look">{v.look}</p>
          <a className="sc-btn" data-testid={`sc-open-${v.id}`} href={`${BASE}${v.id}/`}>Open site</a>
          <div className="sc-why" data-testid={`sc-why-${v.id}`}>
            <h3>Why this design</h3>
            <dl>
              <div data-testid={`sc-why-${v.id}-trust`}><dt>The trust idea</dt><dd>{v.trust}</dd></div>
              <div data-testid={`sc-why-${v.id}-audience`}><dt>Who it is for</dt><dd>{v.audience}</dd></div>
              <div data-testid={`sc-why-${v.id}-path`}><dt>The path to a conversation</dt><dd>{v.path}</dd></div>
            </dl>
          </div>
        </div>
        <div className="sc-shots">
          {shot("desktop", 1200, 750, "desktop view of the first screen")}
          {shot("phone", 585, 1266, "phone view of the first screen")}
        </div>
      </div>
      <table className="sc-table" data-testid={`sc-table-${v.id}`}>
        <caption>How it delivers the ten objectives</caption>
        <thead><tr><th scope="col">Objective</th><th scope="col">How it delivers it</th></tr></thead>
        <tbody>
          {v.rows.map((r, i) => (
            <tr key={BRIEF_OBJECTIVES[i]}><th scope="row">{r.objective}</th><td>{r.how}</td></tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}

export default function Showcase() {
  useEffect(() => { loadNewsreader(); loadInter(); }, []);
  const t = showcaseTitle;
  return (
    <div className="sc-page">
      <header className="sc-strip">
        <div className="sc-wrap sc-strip-in">
          <img src={`${BASE}brand/favicon.svg`} width={28} height={28} alt="" />
          <span className="sc-brand">BMTech</span>
        </div>
      </header>
      <main id="main" className="sc-wrap">
        <section className="sc-title" data-testid="sc-title">
          <p className="sc-eyebrow">{t.eyebrow}</p>
          <h1>{t.title}</h1>
          <p className="sc-lede">{t.lede}</p>
          <p className="sc-note">{t.note}</p>
        </section>

        <section className="sc-research" data-testid="sc-research" aria-labelledby="sc-research-h">
          <h2 id="sc-research-h">What research says makes a good consulting-firm site</h2>
          <p className="sc-lede">{researchIntro}</p>
          <ul>
            {research.map((r) => (
              <li key={r.id}>
                <p className="sc-claim">{r.claim}</p>
                <p className="sc-source">
                  <cite>{r.source}</cite>
                  {r.vendor && <span className="sc-vendor">vendor source</span>}
                </p>
                <p className="sc-so"><strong>So what:</strong> {r.so}</p>
              </li>
            ))}
          </ul>
        </section>

        {showcaseVariants.map((v) => <Card key={v.id} v={v} />)}

        <section className="sc-plan" data-testid="sc-plan" aria-labelledby="sc-plan-h">
          <h2 id="sc-plan-h">{testPlan.title}</h2>
          <p className="sc-lede">{testPlan.lede}</p>
          <h3>Hypotheses</h3>
          <div className="sc-hyps">
            {showcaseVariants.map((v) => (
              <div key={v.id} className={`sc-hyp sc-v-${v.id}`} data-testid={`sc-hyp-${v.id}`}>
                <span className="sc-chip" aria-hidden="true">{v.id.toUpperCase()}</span>
                <p><strong>{v.name}</strong></p>
                <p>{v.hypothesis}</p>
              </div>
            ))}
          </div>
          <h3>Metrics</h3>
          <div className="sc-metrics">
            <div data-testid="sc-primary-metric"><h4>{testPlan.primary.label}</h4><p>{testPlan.primary.text}</p></div>
            <div data-testid="sc-secondary-metric"><h4>{testPlan.secondary.label}</h4><p>{testPlan.secondary.text}</p></div>
          </div>
          <p>{testPlan.diagnostics}</p>
          <p>{testPlan.guardrails}</p>
          <h3>Kept equal in all three</h3>
          <ul className="sc-equal">{testPlan.equalised.map((e) => <li key={e}>{e}</li>)}</ul>
          <h3>Run length and traffic</h3>
          <p>{testPlan.run}</p>
          <p>{testPlan.traffic}</p>
          <h3>Qualitative checks</h3>
          <p>{testPlan.qualitative}</p>
        </section>
      </main>
      <footer className="sc-foot">
        <div className="sc-wrap"><p>Placeholder content is labelled on the sites. All demos run on fictional data.</p></div>
      </footer>
    </div>
  );
}
