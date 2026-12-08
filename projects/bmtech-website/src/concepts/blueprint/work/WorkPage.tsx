import Link from "next/link";
import { articles, tags } from "../../../content/articles";
import { authorityArticles } from "../../../core/work";
import { caseStudies } from "../../../content/case-studies";
import { credentials } from "../../../content/credentials";
import { methodSteps } from "../../../content/method";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";

const labelClass =
  "inline-block rounded-bp border border-bp-rule px-2 py-0.5 font-bp-mono text-xs text-bp-ink-muted";
const furtherReading = authorityArticles(articles, tags);

export function WorkPage() {
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">Blueprint / Work</p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold lg:text-5xl">
        Case studies and credibility
      </h1>
      <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
        Short stories of the kind of work we do. Every story and credential here is a sample written
        for this prototype; none describes a real client.
      </p>
      <h2 className="mt-10 font-bp-serif text-2xl font-semibold">Case studies</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2">
        {caseStudies.map((c) => (
          <li key={c.id} className="rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
            <IllustrativeLabel className={labelClass} />
            <h3 className="mt-2 font-bp-serif text-xl font-semibold">
              <Link
                href={`/blueprint/work/${c.slug}`}
                className="inline-flex min-h-11 items-center underline decoration-bp-rule underline-offset-4 hover:decoration-bp-ink"
              >
                {c.title}
              </Link>
            </h3>
            <p className="mt-1 text-bp-ink-muted">{c.summary}</p>
          </li>
        ))}
      </ul>
      <section id="credibility" aria-labelledby="credibility-h" className="mt-14 scroll-mt-6">
        <h2 id="credibility-h" className="font-bp-serif text-2xl font-semibold">
          Credibility
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {credentials.map((c) => (
            <li key={c.id} className="rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
              <IllustrativeLabel className={labelClass} />
              <h3 className="mt-2 font-bp-serif text-xl font-semibold">{c.title}</h3>
              <p className="mt-1 text-bp-ink-muted">{c.summary}</p>
            </li>
          ))}
        </ul>
        <h3 className="mt-10 font-bp-serif text-xl font-semibold">
          Technical authority: how we build
        </h3>
        <p className="mt-2 max-w-prose text-bp-ink-muted">
          Each stage of our method produces named deliverables you can inspect.
        </p>
        <ul className="mt-4 max-w-prose list-disc space-y-1 pl-5">
          {methodSteps.map((s) => (
            <li key={s.id}>
              <span className="font-semibold">{s.name}:</span> {s.deliverables.join(", ")}
            </li>
          ))}
        </ul>
        <h3 className="mt-6 font-bp-serif text-xl font-semibold">
          Further reading on engineering and governance
        </h3>
        <ul className="mt-2 space-y-1">
          {furtherReading.map((a) => (
            <li key={a.id}>
              <Link
                href={`/blueprint/insights/${a.slug}`}
                className="inline-flex min-h-11 items-center underline"
              >
                {a.title}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
