import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { insightAuthor, insights } from "../../../content";
import { track } from "../../../analytics";
import { PageHead } from "../components/PageHead";
import { CtaBand } from "../sections/Common";
import { useTitle } from "../useTitle";
import NotFound from "./NotFound";

const topics = Array.from(new Set(insights.map((i) => i.section)));

export function Insights() {
  useTitle("Insights | BMTech");
  const [topic, setTopic] = useState<string>("all");
  const visible = insights; // published pages only; drafts never reach the public list
  const shown = visible.filter((i) => topic === "all" || i.section === topic);
  return (
    <main id="main" className="c-main">
      <PageHead title="What we have written" lede="Pages from our public portal, written by the team. They open on the portal in a new tab." />
      <section className="c-section" aria-label="Articles">
        <div className="c-wrap">
          <div className="c-filter" role="group" aria-label="Topic">
            <span className="c-filter__legend">Topic</span>
            {["all", ...topics].map((t) => (
              <button key={t} type="button" className="c-chip c-chip--sm" aria-pressed={topic === t} data-testid={`c-ins-topic-${t}`} onClick={() => setTopic(t)}>{t === "all" ? "All" : t[0].toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
          <p className="c-note" role="status">Showing {shown.length} of {visible.length}</p>
          <ul className="c-ins c-ins--page">
            {shown.map((a) => (
              <li key={a.slug} data-testid="c-ins-item" data-section={a.section}>
                <a href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => track("insight_open", { slug: a.slug })}>
                  <time dateTime={a.date}>{a.date}</time>
                  <span>
                    <span className="c-ins__tags"><span className="c-tag">{a.section}</span></span>
                    <h2 className="c-ins__t">{a.title}</h2>
                    <p>{a.summary}</p>
                    <span className="c-ins__meta">{insightAuthor(a.owner)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <CtaBand />
    </main>
  );
}

export function InsightDetail() {
  const { slug = "" } = useParams();
  const a = insights.find((i) => i.slug === slug);
  useTitle(a ? `${a.title} | BMTech` : "Article not found | BMTech");
  if (!a) return <NotFound />;
  return (
    <main id="main" className="c-main">
      <PageHead title={a.title} lede={a.summary}>
        <p className="c-note">{a.date} · {a.section} · {insightAuthor(a.owner)}{a.status === "draft" && <> · <span className="c-tag">Draft</span></>}</p>
        <p><a className="c-btn c-btn--ghost" href={a.href} target="_blank" rel="noopener noreferrer" onClick={() => track("insight_open", { slug: a.slug })}>Read on the portal</a></p>
      </PageHead>
      <section className="c-section"><div className="c-wrap"><Link className="c-link" to="/insights">All insights</Link></div></section>
      <CtaBand />
    </main>
  );
}
