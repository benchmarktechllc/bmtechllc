import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ReplyLine } from "../../shared-ui";
import { useTitle } from "./Stub";

/** Page frame: one h1, index label, lede. Every inner page uses it so headers match. */
export function Page({ title, index, h1, lede, children, wide = true }: { title: string; index: string; h1: string; lede?: ReactNode; children: ReactNode; wide?: boolean }) {
  useTitle(`${title} | BMTech`);
  return (
    <main id="main" className="b-main">
      <header className={`b-wrap b-pagehead${wide ? "" : " b-narrow"}`}>
        <span hidden data-page-index={index} />
        <h1 className="b-h1">{h1}</h1>
        {lede ? <p className="b-lede">{lede}</p> : null}
      </header>
      {children}
    </main>
  );
}

export function Section({ id, title, lede, children }: { id: string; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section className="b-section b-wrap" aria-labelledby={id}>
      <header className="b-sechead">
        <h2 id={id} className="b-h2">{title}</h2>
        {lede ? <p className="b-lede">{lede}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** Plain-words pass over shared content copy (read-only): says what "abstention" does instead of using the term. */
export function plain(t: string): string {
  return t
    .replace(/grounded answers with calibrated abstention/i, "answers from your documents that say \"I'm not sure\" and hand off to a person")
    .replace(/calibrated abstention/gi, "an \"I'm not sure\" answer that hands off to a person")
    .replace(/the assistant abstains instead of guessing/i, "the assistant says \"I'm not sure\" and hands off to a person instead of guessing")
    .replace(/the assistant abstains when/i, "the assistant says \"I'm not sure\" and hands off to a person when")
    .replace(/abstention rate/gi, "\"I'm not sure\" rate")
    .replace(/\bsweep\b/gi, "page-by-page");
}

export function ChipLabel({ children }: { children: ReactNode }) {
  return <span className="b-chip b-mono">{children}</span>;
}

export function CtaBand({ title = "Start with one process", text = "Tell us about one process and pick a time to talk.", cta = "tell_us" }: { title?: string; text?: string; cta?: string }) {
  return (
    <section className="b-band" aria-labelledby="b-cta-band">
      <div className="b-wrap b-final">
        <h2 id="b-cta-band" className="b-h2">{title}</h2>
        <p className="b-lede">{text}</p>
        <p className="b-hero-cta"><Link to="/start?skip=assessment" className="b-btn b-btn-primary b-btn-lg" data-cta={cta} data-cta-location="band">Tell us about a process</Link>{" "}<Link to="/start" className="b-link b-link-quiet" data-cta="check_fit" data-cta-location="band">Check fit first (2 min)</Link></p>
        <ReplyLine className="b-reply" />
      </div>
    </section>
  );
}
