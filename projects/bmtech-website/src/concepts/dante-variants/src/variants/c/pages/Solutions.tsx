import { Link, useParams } from "react-router-dom";
import { industries, solutionBySlug, solutions } from "../../../content";
import { track } from "../../../analytics";
import { PageHead } from "../components/PageHead";
import { solutionProblems } from "../adapters";
import { Placeholder } from "../../../shared-ui";
import { AskDemo, DemoLabel, ExtractDemo, TriageDemo } from "../demos/Demos";
import { CtaBand } from "../sections/Common";
import { useTitle } from "../useTitle";
import NotFound from "./NotFound";

export function Solutions() {
  useTitle("Solutions | BMTech");
  return (
    <main id="main" className="c-main">
      <PageHead title="Start with the problem you have" lede="Six kinds of work we build agents for. Pick the one that sounds like your week." />
      <section className="c-section" aria-label="Solutions by problem">
        <div className="c-wrap">
          <ul className="c-recs">
            {solutions.map((s, i) => (
              <li key={s.slug} className="c-rec">
                <div className="c-rec__row c-sol__row">
                  <span className="c-rec__n" aria-hidden="true">{i + 1}</span>
                  <div className="c-rec__body">
                    <p className="c-sol__problem">{solutionProblems[s.slug].problem}</p>
                    <h2 className="c-sol__name">{s.name}</h2>
                    <p>{s.summary}</p>
                    <span className="c-rec__proof">Proof: {s.proof.label} <Placeholder id="PH-16" /></span>
                  </div>
                  <Link to={`/solutions/${s.slug}`} className="c-btn c-btn--ghost" data-testid={`c-sol-${s.slug}`} aria-label={`${s.name}: see how it works`}>See how it works</Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <CtaBand />
    </main>
  );
}

export function SolutionDetail() {
  const { slug = "" } = useParams();
  const s = solutionBySlug(slug);
  useTitle(s ? `${s.name} | BMTech` : "Solution not found | BMTech");
  if (!s) return <NotFound />;
  const forIndustries = industries.filter((i) => i.recommendedSolutions.includes(s.slug));
  return (
    <main id="main" className="c-main">
      <PageHead title={s.name} lede={s.summary}>
        <p className="c-note">{solutionProblems[s.slug].problem}: {solutionProblems[s.slug].blurb}</p>
      </PageHead>
      {s.demo && s.demo !== "mapper" && (
        <section className="c-section c-section--warm" aria-labelledby="c-sd-demo">
          <div className="c-wrap">
            <div className="c-section__head"><h2 id="c-sd-demo">Try it on a made-up example</h2></div>
            <div className="c-rec__panel">
              <DemoLabel />
              {s.demo === "extract" && <ExtractDemo />}
              {s.demo === "triage" && <TriageDemo />}
              {s.demo === "ask" && <AskDemo />}
            </div>
          </div>
        </section>
      )}
      {(
        <section className="c-section" aria-labelledby="c-sd-proof">
          <div className="c-wrap c-build">
            <div className="c-build__main">
              <h2 id="c-sd-proof">Proof: {s.proof.label} <Placeholder id="PH-16" /></h2>
            </div>
            {forIndustries.length > 0 && (
              <div className="c-facts">
                <h3>Common for</h3>
                <ul>{forIndustries.map((i) => <li key={i.slug}><Link className="c-link" to={`/for/${i.slug}`}>{i.name}</Link></li>)}</ul>
              </div>
            )}
          </div>
        </section>
      )}
      <CtaBand />
    </main>
  );
}
