"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState, type RefObject } from "react";
import type { Article, Tag } from "../../../core/content/schema";
import {
  articleCountLabel,
  insightsFilterQuery,
  normalizeQuery,
  parseInsightsFilter,
  resolveTextOnUrlChange,
  searchArticles,
  MAX_QUERY_LENGTH,
  type InsightsFilter,
} from "../../../core/insights";
import { ArticleList } from "./ArticleList";

interface Props {
  articles: readonly Article[];
  tags: readonly Tag[];
}

const DEBOUNCE_MS = 300;
const NO_FILTER: InsightsFilter = { query: "", tagId: null };
const controlClass =
  "mt-1 block min-h-11 w-full rounded-cr border border-cr-line-strong bg-cr-surface-raised px-3 text-cr-ink";

interface ViewProps extends Props {
  text: string;
  tagId: string | null;
  /** Query behind the live-region count: the debounced (URL) value, so it is not read per keystroke. */
  announcedQuery?: string;
  /** Undefined in the prerender fallback: controls render disabled so layout matches the live page. */
  onText?: (v: string) => void;
  onTag?: (v: string | null) => void;
  onReset?: () => void;
  onClear?: () => void;
  searchRef?: RefObject<HTMLInputElement | null>;
}

function View({
  articles,
  tags,
  text,
  tagId,
  announcedQuery,
  onText,
  onTag,
  onReset,
  onClear,
  searchRef,
}: ViewProps) {
  const base = useId();
  const disabled = !onText;
  const query = normalizeQuery(text);
  const shown = searchArticles(articles, tags, { query, tagId });
  const announced = searchArticles(articles, tags, {
    query: announcedQuery ?? query,
    tagId,
  });
  const tagName = tags.find((t) => t.id === tagId)?.name ?? null;
  // React escapes text children, so the query can be echoed literally.
  const shownQuery = query;
  const message = [
    query ? `No articles match "${shownQuery}"` : "No articles match",
    tagName ? `in ${tagName}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <div className="mt-8 flex flex-wrap items-end gap-4">
        <div className="min-w-56 flex-[2]">
          <label htmlFor={`${base}-q`} className="font-cr-mono text-sm">
            Search intel
          </label>
          <input
            ref={searchRef}
            id={`${base}-q`}
            type="search"
            autoComplete="off"
            maxLength={MAX_QUERY_LENGTH}
            className={controlClass}
            disabled={disabled}
            value={text}
            onChange={(e) => onText?.(e.target.value)}
          />
        </div>
        <div className="min-w-48 flex-1">
          <label htmlFor={`${base}-tag`} className="font-cr-mono text-sm">
            Tag
          </label>
          <select
            id={`${base}-tag`}
            className={controlClass}
            disabled={disabled}
            value={tagId ?? ""}
            onChange={(e) => onTag?.(e.target.value || null)}
          >
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onReset}
          className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-5"
        >
          Reset filters
        </button>
      </div>
      <p aria-live="polite" className="mt-4 font-cr-mono text-sm text-cr-ink-muted">
        {articleCountLabel(announced.length)}
      </p>
      {shown.length === 0 ? (
        <div className="mt-6 rounded-cr border border-cr-line bg-cr-surface-raised p-5">
          <p className=" text-xl font-semibold">{message}</p>
          <p className="mt-2 text-cr-ink-muted">Try different words, or clear the search.</p>
          <button
            type="button"
            onClick={onClear}
            className="mt-4 inline-flex min-h-11 items-center rounded-cr bg-cr-accent px-5 text-cr-accent-ink"
          >
            Clear search and show all articles
          </button>
        </div>
      ) : (
        <ArticleList articles={shown} tags={tags} />
      )}
    </>
  );
}

function Live(props: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const searchRef = useRef<HTMLInputElement>(null);
  const url = parseInsightsFilter(
    new URLSearchParams(params.toString()),
    props.tags.map((t) => t.id),
  );
  const [text, setText] = useState(url.query);
  const [seenUrlQuery, setSeenUrlQuery] = useState(url.query);
  // Last query this component wrote to the URL; a URL catching up to it must not undo newer typing.
  const [written, setWritten] = useState<string | null>(null);

  // Follow external URL changes (Back, deep links) without clobbering what is being typed.
  if (url.query !== seenUrlQuery) {
    setSeenUrlQuery(url.query);
    const next = resolveTextOnUrlChange(text, url.query, written);
    if (next !== null) setText(next);
    if (url.query !== written) setWritten(null);
  }

  // Typing filters from local state; the URL catches up after a pause.
  useEffect(() => {
    const query = normalizeQuery(text);
    if (query === url.query) return;
    const id = setTimeout(() => {
      setWritten(query);
      router.replace(`${pathname}${insightsFilterQuery({ query, tagId: url.tagId })}`, {
        scroll: false,
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text, url.query, url.tagId, pathname, router]);

  function setTag(tagId: string | null) {
    router.push(`${pathname}${insightsFilterQuery({ query: normalizeQuery(text), tagId })}`, {
      scroll: false,
    });
  }
  function reset() {
    setText("");
    if (url.query !== "" || url.tagId !== null) {
      router.push(`${pathname}${insightsFilterQuery(NO_FILTER)}`, { scroll: false });
    }
  }
  function clear() {
    reset();
    searchRef.current?.focus();
  }

  return (
    <View
      {...props}
      text={text}
      tagId={url.tagId}
      announcedQuery={url.query}
      onText={setText}
      onTag={setTag}
      onReset={reset}
      onClear={clear}
      searchRef={searchRef}
    />
  );
}

export function IntelExplorer(props: Props) {
  return (
    <Suspense fallback={<View {...props} text="" tagId={null} />}>
      <Live {...props} />
    </Suspense>
  );
}
