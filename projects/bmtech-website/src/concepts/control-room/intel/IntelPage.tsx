import { articles, tags } from "../../../content/articles";
import { credentials } from "../../../content/credentials";
import { methodSteps } from "../../../content/method";
import { authorityArticles } from "../../../core/work";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";
import { IntelExplorer } from "./IntelExplorer";

const labelClass =
  "inline-block rounded-cr border border-cr-line-strong px-2 py-0.5 font-cr-mono text-xs text-cr-ink-muted";
const furtherReading = authorityArticles(articles, tags);

export function IntelPage() {
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-accent">$ intel --search</p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">Intel</h1>
      <p className="mt-4 max-w-prose text-lg text-cr-ink-muted">
        Short, practical notes on adopting AI agents. Search by word or filter by tag.
      </p>
      <IntelExplorer articles={articles} tags={tags} />
      <section id="credibility" aria-labelledby="credibility-h" className="mt-14 scroll-mt-6">
        <h2 id="credibility-h" className="text-2xl font-semibold">
          Credibility
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {credentials.map((c) => (
            <li key={c.id} className="rounded-cr border border-cr-line bg-cr-surface-raised p-5">
              <IllustrativeLabel className={labelClass} />
              <h3 className="mt-2 text-xl font-semibold">{c.title}</h3>
              <p className="mt-1 text-cr-ink-muted">{c.summary}</p>
            </li>
          ))}
        </ul>
        <h3 className="mt-10 text-xl font-semibold">Technical authority: how we build</h3>
        <p className="mt-2 max-w-prose text-cr-ink-muted">
          Each stage of our protocol produces named deliverables you can inspect.
        </p>
        <ul className="mt-4 max-w-prose list-disc space-y-1 pl-5">
          {methodSteps.map((s) => (
            <li key={s.id}>
              <span className="font-semibold">{s.name}:</span> {s.deliverables.join(", ")}
            </li>
          ))}
        </ul>
        <h3 className="mt-6 text-xl font-semibold">Engineering and governance reading</h3>
        <p className="mt-2 max-w-prose text-cr-ink-muted">Found in the article list above:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {furtherReading.map((a) => (
            <li key={a.id}>{a.title}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
