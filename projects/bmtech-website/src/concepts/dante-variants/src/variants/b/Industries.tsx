import { Link } from "react-router-dom";
import { industries, solutionBySlug } from "../../content";
import { Example } from "../../shared-ui";
import { CtaBand, Page } from "./ui";
import { industryArt } from "./art";

export default function Industries() {
  const list = industries.filter((i) => i.slug !== "other");
  return (
    <Page title="Industries" index="industries / where we work" h1="Where we work" lede="Three kinds of business where the back office eats the week. Pick yours to see what we would build first.">
      <div className="b-wrap b-ind-page">
        {list.map((i) => (
          <section key={i.slug} id={i.slug} className="b-panel b-ind-sec" aria-labelledby={`b-ind-${i.slug}`}>
            <figure className="b-frame b-frame-wide"><img src={industryArt(i.slug).src} width={960} height={720} alt={industryArt(i.slug).alt} loading="lazy" /></figure>
            <div className="b-ind-main">
              <h2 id={`b-ind-${i.slug}`} className="b-h3">{i.name}</h2>
              <p className="b-lede">{i.lede}</p>
              <p><Link to={`/solutions?industry=${i.slug}`} className="b-btn b-btn-primary" data-testid={`b-ind-filter-${i.slug}`} data-nav="/solutions">Filter catalog to this industry</Link></p>
            </div>
            <div className="b-ind-col">
              <h3 className="b-h5">Where the time goes <Example /></h3>
              <ul className="b-ind-list">{i.timeSinks.map((t) => <li key={t} className="b-mono">{t}</li>)}</ul>
            </div>
            <div className="b-ind-col">
              <h3 className="b-h5">Recommended solutions</h3>
              <ul className="b-linklist">
                {i.recommendedSolutions.map((slug) => {
                  const s = solutionBySlug(slug);
                  return s ? <li key={slug}><Link to={`/solutions/${slug}`} className="b-link">{s.name}</Link></li> : null;
                })}
              </ul>
            </div>
          </section>
        ))}
      </div>
      <CtaBand text="Not sure which one is yours? Take the two-minute assessment and get a recommended starting point." />
    </Page>
  );
}
