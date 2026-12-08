import { Placeholder, SecurityBlock } from "../../../shared-ui";
import { approach, principles } from "../../../content";
import { PageHead } from "../components/PageHead";
import { CtaBand } from "../sections/Common";
import { useTitle } from "../useTitle";

export default function Approach() {
  useTitle("Approach | BMTech");
  return (
    <main id="main" className="c-main">
      <PageHead title="How we work, one stage at a time" lede="You see the result and the test before the build starts." />
      <section className="c-section" aria-labelledby="c-ap-h">
        <div className="c-wrap">
          <div className="c-section__head"><h2 id="c-ap-h">Five stages</h2></div>
          <ol className="c-steps">
            {approach.map((s) => (
              <li key={s.id} className="c-step">
                <span className="c-step__n" aria-hidden="true">{s.n}</span>
                <div className="c-step__body">
                  <h3>{s.title}</h3>
                  <p>{s.summary}</p>
                  {s.placeholders?.map((id) => <p key={id} className="c-note"><Placeholder id={id} /></p>)}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="c-section c-section--warm" aria-labelledby="c-pr-h">
        <div className="c-wrap">
          <div className="c-section__head"><h2 id="c-pr-h">What we hold ourselves to</h2></div>
          <ul className="c-bullets c-bullets--wide">{principles.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      </section>
      <section className="c-section" aria-labelledby="c-sec-h">
        <div className="c-wrap">
          <div className="c-section__head"><h2 id="c-sec-h">Security and your data</h2></div>
          <SecurityBlock />
        </div>
      </section>
      <CtaBand />
    </main>
  );
}
