import { useEffect } from "react";

export function useTitle(title: string) {
  useEffect(() => { document.title = title; }, [title]);
}

/** Minimal labeled page so every nav link resolves until its slice is built. */
export default function Stub({ title }: { title: string }) {
  useTitle(`${title} | BMTech`);
  return (
    <main id="main" className="b-main">
      <div className="b-wrap b-stub">
        <h1 className="b-h2">{title}</h1>
        <p className="b-muted">Coming in the next slice</p>
      </div>
    </main>
  );
}
