import Link from "next/link";
import type { Article, Tag } from "../../../core/content/schema";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";

const labelClass =
  "inline-block rounded-bp border border-bp-rule px-2 py-0.5 font-bp-mono text-xs text-bp-ink-muted";

export function ArticleList({
  articles,
  tags,
}: {
  articles: readonly Article[];
  tags: readonly Tag[];
}) {
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {articles.map((a) => (
        <li key={a.id} className="rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
          <IllustrativeLabel className={labelClass} />
          <h2 className="mt-2 font-bp-serif text-xl font-semibold">
            <Link
              href={`/blueprint/insights/${a.slug}`}
              className="inline-flex min-h-11 items-center underline decoration-bp-rule underline-offset-4 hover:decoration-bp-ink"
            >
              {a.title}
            </Link>
          </h2>
          <p className="mt-1 text-bp-ink-muted">{a.summary}</p>
          <p className="mt-2 font-bp-mono text-xs text-bp-ink-muted">
            {tags
              .filter((t) => a.tagIds.includes(t.id))
              .map((t) => t.name)
              .join(", ")}{" "}
            · {a.readingMinutes} min read
          </p>
        </li>
      ))}
    </ul>
  );
}
