"""Keep the `feeds` table in step with config/feeds.yaml (the source of truth)."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import datetime

from article_aggregator.config import FeedConfig
from article_aggregator.db.connection import Connection


def sync_feeds(conn: Connection, feeds: Sequence[FeedConfig], now: datetime) -> list[str]:
    """Upsert every configured feed (clearing `removed_at`) and mark feeds no longer in the
    config as removed. Returns the URLs newly marked removed. Removed feeds keep their articles."""
    with conn.transaction():
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO feeds (url, name, enabled) VALUES (%s, %s, %s)"
                " ON CONFLICT (url) DO UPDATE"
                " SET name = EXCLUDED.name, enabled = EXCLUDED.enabled, removed_at = NULL",
                [(feed.url, feed.name, feed.enabled) for feed in feeds],
            )
        rows = conn.execute(
            "UPDATE feeds SET removed_at = %s"
            " WHERE removed_at IS NULL AND NOT (url = ANY(%s))"
            " RETURNING url",
            (now, [feed.url for feed in feeds]),
        ).fetchall()
    return sorted(url for (url,) in rows)
