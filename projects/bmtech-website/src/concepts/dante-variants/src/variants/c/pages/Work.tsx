import { Placeholder } from "../../../shared-ui";
import { proofStats, work } from "../../../content";
import { PageHead } from "../components/PageHead";
import { clean } from "../adapters";
import { CtaBand } from "../sections/Common";
import { useTitle } from "../useTitle";

export function Work() {
  useTitle("Work | BMTech");
  return (
    <main id="main" className="c-main">
      <PageHead title="What we have built" lede="Our portfolio is being assembled. Each card below holds the place of a project that will be added once it is approved." />
      <section className="c-section c-section--warm" aria-label="Proof">
        <div className="c-wrap">
          <ul className="c-proof">
            {proofStats.map((p) => (
              <li key={p.id}><span className="c-big c-proof__v"><Placeholder id="PH-17" /></span><span>{p.label}</span></li>
            ))}
          </ul>
        </div>
      </section>
      <section className="c-section" aria-labelledby="c-work-h">
        <div className="c-wrap">
          <div className="c-section__head"><h2 id="c-work-h">Projects</h2></div>
          <ul className="c-recs">
            {work.map((w) => (
              <li key={w.slug} className="c-rec">
                <div className="c-rec__row c-work__row">
                  <div className="c-rec__body">
                    <h3 className="c-sol__name"><Placeholder id="PH-16" /></h3>
                    <p>{clean(w.summary)}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <CtaBand withLine={false} />
    </main>
  );
}
