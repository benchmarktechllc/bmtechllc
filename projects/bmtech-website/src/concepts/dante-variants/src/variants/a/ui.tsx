import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTitle } from "./hooks";

export const pad = (n: number) => String(n).padStart(2, "0");
export const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

/** Page frame: sets the title, one h1, optional lede, then the page body. */
export function Page({ title, h1, lede, children, narrow }: { title: string; h1?: string; lede?: ReactNode; children: ReactNode; narrow?: boolean }) {
  useTitle(title);
  return (
    <main id="main" tabIndex={-1} className="a-main">
      <header className="a-page-head">
        <div className="a-container">
          <h1 className="a-h1 a-h1-page">{h1 ?? title}</h1>
          {lede ? <p className="a-lede">{lede}</p> : null}
        </div>
      </header>
      <div className={narrow ? "a-container a-narrow" : "a-container"}>{children}</div>
    </main>
  );
}

/** A titled block inside a page, separated by a hairline. */
export function Block({ id, title, intro, children }: { id?: string; title: string; intro?: ReactNode; children: ReactNode }) {
  const hid = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={hid} className="a-block">
      <div className="a-block-head">
        <h2 id={hid} className="a-h2">{title}</h2>
        {intro ? <p className="a-section-intro">{intro}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Closing call to action used at the foot of content pages. */
export function EndCta({ testid, text = "Book a teardown" }: { testid?: string; text?: string }) {
  return (
    <section className="a-endcta" aria-label="Next step">
      <p className="a-h3">Start with one process. We will agree one number before anything is built.</p>
      <EndLink testid={testid} text={text} />
    </section>
  );
}

function EndLink({ testid, text }: { testid?: string; text: string }) {
  return (
    <Link to="/contact" className="a-btn a-btn-primary a-btn-lg" data-testid={testid} data-cta="book_teardown" data-cta-location="page_end">{text}</Link>
  );
}

/** Local adapter: plain buyer wording for shared content that still carries engineering terms. */
export function buyer(s: string): string {
  return s
    .replace(/calibrated abstention/gi, "answers that say when the evidence is thin")
    .replace(/deterministic demo data/gi, "Sample demo data")
    .replace(/deterministic demo/gi, "sample demo")
    .replace(/Proven by seeded bugs that must turn the gate red\./g, "Every change is checked before it ships, including deliberate mistakes that must be caught.")
    .replace(/Seeded bugs must turn the gate red\./g, "Deliberate mistakes must be caught before anything ships.")
    .replace(/Locked results, gates, seeded-bug proof/g, "Locked results and release checks")
    .replace(/(\d+) sweep checks per gate run/g, (_m, n: string) => `${n} automated checks before every release`);
}
