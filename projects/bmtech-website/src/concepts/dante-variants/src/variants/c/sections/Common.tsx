import { Link } from "react-router-dom";
import { FirstConversation, Placeholder } from "../../../shared-ui";
import { approach, latestPublished, team, work } from "../../../content";
import { track } from "../../../analytics";
import { askAbout, clean, firstSentence } from "../adapters";

const MILES = [
  { title: "Teardown and one agreed number", stages: [0, 1] },
  { title: "A working prototype on your examples", stages: [2] },
  { title: "Production build and handover", stages: [3, 4] },
];

export function Days() {
  return (
    <section className="c-section" aria-labelledby="c-90-h">
      <div className="c-wrap">
        <div className="c-section__head"><h2 id="c-90-h">How the work unfolds</h2></div>
        <ol className="c-miles">
          {MILES.map((m, i) => (
            <li key={m.title} className="c-mile">
              <span className="c-mile__n">Milestone {i + 1}</span>
              <h3>{m.title}</h3>
              <p>{m.stages.map((s) => firstSentence(approach[s].summary)).join(" ")}</p>
              <span className="c-mile__when"><Placeholder id="PH-14" /></span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Neutral "what we have built" for the default home: three labelled placeholder cards, no links. */
export function Built() {
  const items = work.slice(0, 3);
  return (
    <section className="c-section c-section--warm" aria-labelledby="c-built-h" data-testid="c-built">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-built-h">What we have built</h2>
          <p>Projects will be added here once they are approved.</p>
        </div>
        <ul className="c-recs">
          {items.map((w) => (
            <li key={w.slug} className="c-rec" data-testid="c-built-card">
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
  );
}

export function Experts({ showAsk = false }: { showAsk?: boolean }) {
  return (
    <section className="c-section c-section--warm" aria-labelledby="c-exp-h">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-exp-h">The people you would talk to</h2>
          <p className="c-note">Initials stand in until headshots arrive: <Placeholder id="PH-02" />. Titles and bios: <Placeholder id="PH-10" />.</p>
        </div>
        <ul className="c-team">
          {team.map((m) => (
            <li key={m.id} className="c-person">
              <span className="c-mono" aria-hidden="true">{m.initials}</span>
              <h3>{m.name}</h3>
              <p className="c-person__title">{m.title}</p>
              <p>{m.bio}</p>
              {showAsk && askAbout[m.id] && (
                <div className="c-person__ask">
                  <h4>Topics to raise with them</h4>
                  <ul>{askAbout[m.id].map((a) => <li key={a}>{a}</li>)}</ul>
                </div>
              )}
              {m.links.length ? (
                <ul className="c-person__links">
                  {m.links.map((l) => (
                    <li key={l.label}>
                      {l.href ? (
                        <a className="c-link" href={l.href} target="_blank" rel="noopener" aria-label={`${m.name} on ${l.label}`}>{l.label}</a>
                      ) : (
                        <Placeholder id={l.placeholder ?? "PH-03"} />
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Insights({ industryName }: { industryName?: string }) {
  const items = latestPublished(3);
  return (
    <section className="c-section" aria-labelledby="c-ins-h">
      <div className="c-wrap">
        <div className="c-section__head">
          <h2 id="c-ins-h">{industryName ? `Reading for ${industryName}` : "Latest from our portal"}</h2>
          <p>{industryName ? "We have not written for this industry yet, so these are our latest portal pages." : "Written by the team, published on our public portal."}</p>
        </div>
        <ul className="c-ins">
          {items.map((a) => (
            <li key={a.slug}>
              <a href={a.href} target="_blank" rel="noreferrer" onClick={() => track("insight_open", { slug: a.slug })}>
                <time dateTime={a.date}>{a.date}</time>
                <span><h3>{a.title}</h3><p>{a.summary}</p></span>
              </a>
            </li>
          ))}
        </ul>
        <p style={{ marginTop: "var(--s4)" }}><Link className="c-link" to="/insights">All insights</Link></p>
      </div>
    </section>
  );
}

export function CtaBand({ withLine = true }: { withLine?: boolean }) {
  return (
    <section className="c-band" aria-labelledby="c-band-h">
      <div className="c-wrap c-band__grid">
        <h2 id="c-band-h" className="c-bubble">Ready to see where your team's time goes? It takes about three minutes.</h2>
        <div className="c-band__actions">
          <Link to="/assessment" className="c-btn c-btn--primary c-btn--lg" data-testid="c-cta-assess" data-cta="assessment" data-cta-location="band">Get my AI fit assessment (3 minutes)</Link>
          <Link to="/book" className="c-link" data-testid="c-cta-book" data-cta="book_call" data-cta-location="band">Book a call</Link>
          {withLine && <FirstConversation />}
        </div>
      </div>
    </section>
  );
}
