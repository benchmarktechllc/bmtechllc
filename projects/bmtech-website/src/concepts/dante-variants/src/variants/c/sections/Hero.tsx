import { Link } from "react-router-dom";
import { FirstConversation, Placeholder } from "../../../shared-ui";
import { industries, type Industry } from "../../../content";
import { heroAlt, heroSrc } from "../adapters";

const NEUTRAL_H1 = ["Tell us what you do.", "We'll show you where the time goes."];
const VALUE_PROP = "We design and build AI agents around how your business actually runs.";

interface Props { industry: Industry | null; fixed: boolean; onPick: (slug: string) => void; onChange: () => void }

export function Hero({ industry, fixed, onPick, onChange }: Props) {
  const key = industry?.slug ?? "neutral";
  return (
    <section className="c-hero" aria-labelledby="c-h1">
      <div className="c-wrap c-hero__grid">
        <div className="c-hero__copy">
          <h1 id="c-h1" data-testid="c-hero-h1">{industry ? industry.headline : NEUTRAL_H1.map((l) => <span key={l} className="c-h1-line">{l} </span>)}</h1>
          <p className="c-hero__lede">{industry ? industry.lede : VALUE_PROP}</p>
          {fixed ? (
            <div className="c-hero__actions">
              <Link to="/assessment" className="c-btn c-btn--primary c-btn--lg" data-cta="assessment" data-cta-location="hero">Get my AI fit assessment</Link>
              <Link to="/" className="c-link">Not your industry? See all</Link>
              <FirstConversation />
            </div>
          ) : (
            <div className="c-ask" role="group" aria-labelledby="c-q">
              <p className="c-ask__q" id="c-q" data-testid="c-hero-question">What does your business do?</p>
              <div className="c-chips">
                {industries.map((i) => (
                  <button key={i.slug} type="button" className="c-chip" data-testid={`c-chip-${i.slug}`} aria-pressed={industry?.slug === i.slug} onClick={() => onPick(i.slug)}>{i.name}</button>
                ))}
              </div>
              {industry && <button type="button" className="c-link" data-testid="c-change" style={{ justifySelf: "start", background: "none", border: 0, cursor: "pointer", padding: 0 }} onClick={onChange}>Change</button>}
            </div>
          )}
        </div>
        <div className="c-hero__media">
          <div className="c-frame">
            <img key={key} data-testid="c-hero-img" src={heroSrc(industry?.slug)} alt={heroAlt[key]} width="960" height="720" />
          </div>
          <p className="c-note"><Placeholder id="PH-11">Hero copy: drafted, needs approval</Placeholder></p>
        </div>
      </div>
    </section>
  );
}
