"""Digest rows, the snapshot, per-message bookkeeping and prune (SPEC.md *Digest procedure*)."""

from __future__ import annotations

import logging
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from article_aggregator.db.connection import Connection

log = logging.getLogger(__name__)

KEY_RETENTION = timedelta(days=90)
ARTICLE_RETENTION = timedelta(days=90)

_ARTICLE_COLUMNS = (
    "a.id, f.name, a.url, a.title, a.rss_summary, a.published_at, a.first_seen_at,"
    " a.matched_keywords, a.discord_message_id, a.summary, a.summary_status"
)


@dataclass(frozen=True)
class DigestRow:
    id: int
    digest_date: date
    status: str
    ranked_article_ids: list[int]
    header_message_id: str | None


@dataclass(frozen=True)
class DigestArticle:
    id: int
    feed_name: str
    url: str
    title: str
    rss_summary: str
    published_at: datetime | None
    first_seen_at: datetime
    keywords: tuple[str, ...]
    discord_message_id: str | None
    summary: str | None = None
    summary_status: str = "pending"


@dataclass(frozen=True)
class PruneResult:
    keys: int
    articles: int
    feeds: int


def get_digest(conn: Connection, digest_date: date) -> DigestRow | None:
    row = conn.execute(
        "SELECT id, digest_date, status, ranked_article_ids, header_message_id"
        " FROM digests WHERE digest_date = %s",
        (digest_date,),
    ).fetchone()
    if row is None:
        return None
    return DigestRow(row[0], row[1], row[2], list(row[3]), row[4])


def _article(row: tuple[object, ...]) -> DigestArticle:
    return DigestArticle(
        id=row[0],  # type: ignore[arg-type]
        feed_name=row[1],  # type: ignore[arg-type]
        url=row[2],  # type: ignore[arg-type]
        title=row[3],  # type: ignore[arg-type]
        rss_summary=row[4],  # type: ignore[arg-type]
        published_at=row[5],  # type: ignore[arg-type]
        first_seen_at=row[6],  # type: ignore[arg-type]
        keywords=tuple(row[7]),  # type: ignore[arg-type]
        discord_message_id=row[8],  # type: ignore[arg-type]
        summary=row[9],  # type: ignore[arg-type]
        summary_status=row[10],  # type: ignore[arg-type]
    )


def pending_articles(conn: Connection) -> list[DigestArticle]:
    """Every article that is pending and not yet in a digest."""
    rows = conn.execute(
        f"SELECT {_ARTICLE_COLUMNS} FROM articles a JOIN feeds f ON f.url = a.feed_url"
        " WHERE a.delivery_status = 'pending' AND a.digest_id IS NULL"
    ).fetchall()
    return [_article(row) for row in rows]


def articles_by_id(conn: Connection, ids: Sequence[int]) -> list[DigestArticle]:
    """The articles with these ids, in the order given."""
    rows = conn.execute(
        f"SELECT {_ARTICLE_COLUMNS} FROM articles a JOIN feeds f ON f.url = a.feed_url"
        " WHERE a.id = ANY(%s)",
        (list(ids),),
    ).fetchall()
    by_id = {article.id: article for article in map(_article, rows)}
    return [by_id[i] for i in ids if i in by_id]


def create_snapshot(
    conn: Connection, digest_date: date, ranked_ids: Sequence[int], now: datetime
) -> DigestRow:
    """Insert the `posting` row and claim the snapshot articles, in one transaction."""
    with conn.transaction():
        row = conn.execute(
            "INSERT INTO digests (digest_date, status, ranked_article_ids, started_at)"
            " VALUES (%s, 'posting', %s, %s) RETURNING id",
            (digest_date, list(ranked_ids), now),
        ).fetchone()
        assert row is not None
        digest_id: int = row[0]
        conn.execute(
            "UPDATE articles SET digest_id = %s WHERE id = ANY(%s)", (digest_id, list(ranked_ids))
        )
    return DigestRow(digest_id, digest_date, "posting", list(ranked_ids), None)


def create_empty(conn: Connection, digest_date: date, now: datetime) -> DigestRow:
    row = conn.execute(
        "INSERT INTO digests (digest_date, status, started_at, finished_at, article_count)"
        " VALUES (%s, 'empty', %s, %s, 0) RETURNING id",
        (digest_date, now, now),
    ).fetchone()
    assert row is not None
    return DigestRow(row[0], digest_date, "empty", [], None)


def set_status(conn: Connection, digest_id: int, status: str) -> None:
    conn.execute("UPDATE digests SET status = %s WHERE id = %s", (status, digest_id))


def set_header_message(conn: Connection, digest_id: int, message_id: str) -> None:
    conn.execute(
        "UPDATE digests SET header_message_id = %s WHERE id = %s", (message_id, digest_id)
    )


def record_posted(conn: Connection, article_id: int, message_id: str, now: datetime) -> None:
    """One transaction per article: its message id, posted time and status."""
    with conn.transaction():
        conn.execute(
            "UPDATE articles SET discord_message_id = %s, posted_at = %s,"
            " delivery_status = 'posted' WHERE id = %s",
            (message_id, now, article_id),
        )


def finalize(
    conn: Connection, digest_id: int, ranked_ids: Sequence[int], shown: int, now: datetime
) -> None:
    """Retire the rest of the snapshot as `skipped` and mark the digest `posted`, in one
    transaction. Only snapshot articles (by id) are touched."""
    with conn.transaction():
        conn.execute(
            "UPDATE articles SET delivery_status = 'skipped'"
            " WHERE id = ANY(%s) AND delivery_status = 'pending'",
            (list(ranked_ids),),
        )
        conn.execute(
            "UPDATE digests SET status = 'posted', finished_at = %s, article_count = %s"
            " WHERE id = %s",
            (now, shown, digest_id),
        )


def prune(conn: Connection, now: datetime) -> PruneResult:
    """Delete old dedup state (SPEC.md step 6). `pending` articles are never deleted."""
    with conn.transaction():
        keys = conn.execute(
            "DELETE FROM article_keys WHERE last_seen_at < %s", (now - KEY_RETENTION,)
        ).rowcount
        articles = conn.execute(
            "DELETE FROM articles a WHERE a.delivery_status <> 'pending'"
            " AND a.first_seen_at < %s"
            " AND NOT EXISTS (SELECT 1 FROM article_keys k WHERE k.article_id = a.id)",
            (now - ARTICLE_RETENTION,),
        ).rowcount
        feeds = conn.execute(
            "DELETE FROM feeds f WHERE f.removed_at IS NOT NULL"
            " AND NOT EXISTS (SELECT 1 FROM articles a WHERE a.feed_url = f.url)"
        ).rowcount
    return PruneResult(keys, articles, feeds)
