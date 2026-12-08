import Link from "next/link";
import { tags } from "../../../content/articles";
import type { Article } from "../../../core/content/schema";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";

const labelClass =
  "inline-block rounded-cr border border-cr-line-strong px-2 py-0.5 font-cr-mono text-xs text-cr-ink-muted";

export function ArticleDetail({ article }: { article: Article }) {
  const its = tags.filter((t) => article.tagIds.includes(t.id));
  return (
    <div className="px-4 py-8 lg:px-8 lg:py-12">
      <p className="font-cr-mono text-sm text-cr-ink-muted">
        <Link href="/control-room/intel" prefetch={false} className="underline">
          All intel
        </Link>{" "}
        / Article
      </p>
      <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-semibold lg:text-4xl">
        {article.title}
      </h1>
      <p className="mt-3 flex flex-wrap items-center gap-3 font-cr-mono text-sm text-cr-ink-muted">
        <IllustrativeLabel className={labelClass} />
        <span>{article.date}</span>
        <span>{article.readingMinutes} min read</span>
      </p>
      <ul className="mt-4 flex flex-wrap gap-3">
        {its.map((t) => (
          <li key={t.id}>
            <Link
              href={`/control-room/intel?tag=${t.id}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-4"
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
