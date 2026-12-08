import Link from "next/link";
import { tags } from "../../../content/articles";
import type { Article } from "../../../core/content/schema";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";

const labelClass =
  "inline-block rounded-bp border border-bp-rule px-2 py-0.5 font-bp-mono text-xs text-bp-ink-muted";

export function ArticleDetail({ article }: { article: Article }) {
  const its = tags.filter((t) => article.tagIds.includes(t.id));
  return (
    <div className="px-5 py-10 lg:px-12 lg:py-16">
      <p className="font-bp-mono text-sm text-bp-ink-muted">
        <Link href="/blueprint/insights" className="underline">
          Blueprint / Insights
        </Link>{" "}
        / Article
      </p>
      <h1 className="mt-3 max-w-3xl font-bp-serif text-4xl leading-tight font-semibold">
        {article.title}
      </h1>
      <p className="mt-3 flex flex-wrap items-center gap-3 font-bp-mono text-sm text-bp-ink-muted">
        <IllustrativeLabel className={labelClass} />
        <span>{article.date}</span>
        <span>{article.readingMinutes} min read</span>
      </p>
      <ul className="mt-4 flex flex-wrap gap-3">
        {its.map((t) => (
          <li key={t.id}>
            <Link
              href={`/blueprint/insights?tag=${t.id}`}
              className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-4"
            >
              {t.name}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8 max-w-prose space-y-4 text-lg">
        {article.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    </div>
  );
}
