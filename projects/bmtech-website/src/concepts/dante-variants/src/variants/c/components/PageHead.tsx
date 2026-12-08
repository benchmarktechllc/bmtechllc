import type { ReactNode } from "react";

export function PageHead({ title, lede, children }: { title: string; lede?: ReactNode; children?: ReactNode }) {
  return (
    <section className="c-pagehead">
      <div className="c-wrap c-pagehead__in">
        <h1>{title}</h1>
        {lede ? <p className="c-pagehead__lede">{lede}</p> : null}
        {children}
      </div>
    </section>
  );
}
