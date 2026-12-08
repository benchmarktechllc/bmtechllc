import { proofStats, work } from "../../content";
import { Placeholder } from "../../shared-ui";
import { CtaBand, Page, Section, plain } from "./ui";

export default function Work() {
  return (
    <Page title="Work" index="work" h1="Our work" lede="Projects are added here once they are approved. Nothing below is a finished project yet.">
      <section className="b-wrap b-grid-sec" aria-label="Work">
        <ul className="b-ship-grid">
          {work.map((w) => (
            <li key={w.slug} className="b-ship" data-testid="b-work-card" data-slug={w.slug}>
              <h2 className="b-h4"><Placeholder id="PH-16" /></h2>
              <p className="b-muted">{plain(w.summary)}</p>
            </li>
          ))}
        </ul>
      </section>
      <Section id="b-proof" title="Figures" lede="Figures will appear here with their source once they are confirmed.">
        <dl className="b-proof">
          {proofStats.map((s) => (
            <div key={s.id} className="b-panel b-fact">
              <dt className="b-mono b-muted">{s.label}</dt>
              <dd className="b-h3"><Placeholder id="PH-17" /></dd>
            </div>
          ))}
        </dl>
      </Section>
      <CtaBand />
    </Page>
  );
}
