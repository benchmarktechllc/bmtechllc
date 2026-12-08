import { Link } from "react-router-dom";
import { ORG_URL, team } from "../../content";
import { Placeholder } from "../../shared-ui";
import { CtaBand, Page, Section } from "./ui";

const GATE_ROWS = ["Automated tests pass", "Type checks pass", "Fixed example results still match", "A clean build is produced", "The built site is served and loads", "Every user flow is clicked through", "A full check of every page finds nothing broken"];

export default function Team() {
  return (
    <Page title="Team" index="team" h1="Three people, one process at a time" lede="A small team that builds, tests and hands over. You work with the people who write the code.">
      <section className="b-wrap b-grid-sec" aria-label="People">
        <ul className="b-team-grid">
          {team.map((m) => (
            <li key={m.id} className="b-person">
              <p className="b-mono b-mono-mark" aria-hidden="true">{m.initials}</p>
              <div>
                <h2 className="b-h4">{m.name}</h2>
                <p className="b-mono b-muted">{m.title} <Placeholder id={m.draftPlaceholder}>draft</Placeholder></p>
                <p className="b-muted b-bio">{m.bio}</p>
                {m.links.length ? (
                  <p className="b-mono b-links">
                    {m.links.map((l) => l.href ? <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="b-link">{l.label}</a> : <Placeholder key={l.label} id={l.placeholder ?? "PH-03"} />)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <p className="b-mono b-muted">Headshots: <Placeholder id="PH-02" /></p>
      </section>
      <Section id="b-how-build" title="How we build" lede="We agree one number, build it, test it and hand it over. You work with the people who write the code.">
        <p className="b-muted b-prose" data-testid="b-gate-caption">Every change is tested seven ways before it reaches you.</p>
        <ol className="b-gate-log" data-testid="b-gate-log">
          {GATE_ROWS.map((r) => <li key={r} data-testid="b-gate-row">{r}</li>)}
        </ol>
        <p className="b-sol-actions">
          <Link to="/approach" className="b-link">How we work</Link>
          <a href={ORG_URL} target="_blank" rel="noopener noreferrer" className="b-btn b-btn-ghost" data-testid="b-team-github">BMTech on GitHub</a>
        </p>
      </Section>
      <CtaBand />
    </Page>
  );
}
