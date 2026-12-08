import Link from "next/link";
import type { Article, Tag } from "../../../core/content/schema";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";

const labelClass =
  "inline-block rounded-cr border border-cr-line-strong px-2 py-0.5 font-cr-mono text-xs text-cr-ink-muted";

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
        <li key={a.id} className="rounded-cr border border-cr-line bg-cr-surface-raised p-5">
          <IllustrativeLabel className={labelClass} />
          <h2 className="mt-2 text-xl font-semibold">
            <Link
              href={`/control-room/intel/${a.slug}`}
              prefetch={false}
              className="inline-flex min-h-11 items-center underline decoration-cr-line-strong underline-offset-4 hover:decoration-cr-ink"
            >
              {a.title}
            </Link>
          </h2>
          <p className="mt-1 text-cr-ink-muted">{a.summary}</p>
          <p className="mt-2 font-cr-mono text-xs text-cr-ink-muted">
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
