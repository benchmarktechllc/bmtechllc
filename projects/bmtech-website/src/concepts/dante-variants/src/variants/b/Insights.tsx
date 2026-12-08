import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { insightAuthor, insights, type Insight } from "../../content";
import { track } from "../../analytics/track";
import { CtaBand, Page } from "./ui";

/** Local adapter: the shared content carries a portal section, not tags. Tags here are derived from it, never invented. */
export function insightTags(i: Insight): string[] {
  const t: string[] = [];
  const text = `${i.title} ${i.summary}`;
  if (["reference", "playbooks", "methodology"].includes(i.section) || /\b(embedding|security guide|lifecycle)/i.test(text)) t.push("engineering");
  if (/agent|claude|prompt injection|forward deployed/i.test(text)) t.push("agents");
  if (i.section === "guide") t.push("guides");
  return t;
}

const TAGS = [
  { id: "all", label: "All" }, { id: "engineering", label: "Engineering" }, { id: "agents", label: "Agents" },
  { id: "guides", label: "Guides" },
] as const;

const fmt = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

export default function Insights() {
  const [tag, setTag] = useState<string>("all");
  const all = insights;
  const tabs = TAGS.filter((t) => t.id === "all" || all.some((i) => insightTags(i).includes(t.id)));
  const list = all.filter((i) => tag === "all" || insightTags(i).includes(tag));
  return (
    <Page title="Insights" index="insights / portal" h1="Technical notes from our portal" lede="The team writes these on its public portal. Each link opens the portal page.">
      <section className="b-wrap b-grid-sec" aria-label="Articles">
        <div role="tablist" aria-label="Filter by tag" className="b-chips b-tagbar">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" id={`b-ins-tab-${t.id}`} className="b-btn b-btn-sm" data-testid={`b-ins-tag-${t.id}`} aria-selected={tag === t.id} aria-controls="b-ins-list" onClick={() => setTag(t.id)}>{t.label}</button>
          ))}
        </div>
        <div id="b-ins-list" role="tabpanel" aria-labelledby={`b-ins-tab-${tag}`}>
          <p className="b-mono b-muted b-ins-count" role="status">{list.length} of {all.length} articles</p>
          {list.length ? (
            <ol className="b-feed">
              {list.map((i) => (
                <li key={i.slug} className="b-feed-row" data-testid="b-ins-item" data-tags={insightTags(i).join(" ")}>
                  <time className="b-mono b-muted" dateTime={i.date}>{fmt(i.date)}</time>
                  <span className="b-mono b-chip">{i.section}</span>
                  <div>
                    <h2 className="b-h5"><Link to={`/insights/${i.slug}`} onClick={() => track("insight_open", { slug: i.slug })}>{i.title}</Link></h2>
                    <p className="b-muted">{i.summary} <span className="b-mono">By {insightAuthor(i.owner)}</span></p>
                    <p><a href={i.href} target="_blank" rel="noopener noreferrer" className="b-link" data-testid="b-ins-portal-link" aria-label={`Read on the portal: ${i.title}`}>Read on the portal</a></p>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="b-panel b-empty b-muted">No articles with this tag yet.</p>}
        </div>
      </section>
      <CtaBand />
    </Page>
  );
}

export function InsightPage() {
  const slug = useParams().slug ?? "";
  const i = insights.find((x) => x.slug === slug);
  if (!i) return <Page title="Not found" index="insights" h1="That article does not exist" lede={<Link to="/insights" className="b-link">All insights</Link>}><></></Page>;
  return (
    <Page title={i.title} index={`insights / ${i.section}`} h1={i.title} lede={i.summary} wide={false}>
      <div className="b-wrap b-narrow b-grid-sec b-article">
        <p className="b-mono b-muted"><time dateTime={i.date}>{fmt(i.date)}</time> · By {insightAuthor(i.owner)}</p>
        <p><a href={i.href} target="_blank" rel="noopener noreferrer" className="b-btn b-btn-primary" data-testid="b-ins-portal">Read it on the portal</a></p>
        <p><Link to="/insights" className="b-link">All insights</Link></p>
      </div>
      <CtaBand />
    </Page>
  );
}
