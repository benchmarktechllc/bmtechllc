import { ORG_URL, offer } from "../../../content";
import { PageHead } from "../components/PageHead";
import { CtaBand, Experts } from "../sections/Common";
import { useTitle } from "../useTitle";

export default function ExpertsPage() {
  useTitle("Experts | BMTech");
  return (
    <main id="main" className="c-main">
      <PageHead title="The people who will do the work" lede="Three people. You talk to the ones who build it.">
        <p><a className="c-link" data-testid="c-exp-github" href={ORG_URL} target="_blank" rel="noopener">GitHub</a></p>
      </PageHead>
      <Experts showAsk />
      <section className="c-section" aria-labelledby="c-how-h">
        <div className="c-wrap">
          <div className="c-section__head">
            <h2 id="c-how-h">How we build</h2>
          </div>
          <ol className="c-miles c-miles--4">
            {offer.teardown.map((s, i) => (
              <li key={s.id} className="c-mile"><span className="c-mile__n">Step {i + 1}</span><h3>{s.title}</h3><p>{s.summary}</p></li>
            ))}
          </ol>
        </div>
      </section>
      <CtaBand />
    </main>
  );
}
