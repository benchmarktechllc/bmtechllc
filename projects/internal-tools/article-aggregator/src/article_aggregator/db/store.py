"""Store a matched entry once, deduplicated by its keys (SPEC.md *Dedup keys*)."""

from __future__ import annotations

import logging
from datetime import datetime, timedelta

from article_aggregator.db.connection import Connection
from article_aggregator.ingestion.models import Match
from article_aggregator.ingestion.normalize import dedup_keys
from article_aggregator.summarizer import PlainSummarizer, Summarizer, summarize_safely

log = logging.getLogger(__name__)

# A title key only counts as a hit while it is this young; older ones are reassigned.
TITLE_KEY_WINDOW = timedelta(days=7)


class _KeyTaken(Exception):
    """A key was inserted by someone else between our read and our write."""


def store_match(
    conn: Connection,
    *,
    feed_url: str,
    match: Match,
    now: datetime,
    seed: bool = False,
    summarizer: Summarizer | None = None,
) -> int | None:
    """Store `match` as a new article with its keys and return its id, or return None if any
    key is a hit (then the hit keys get `last_seen_at = now`).

    With `seed`, the article is stored as `skipped` so it serves as dedup history only. A new
    article is summarized as it is stored (plain code by default); a summarizer that raises
    leaves the article stored with `summary_status = none`.
    """
    entry = match.entry
    keys = dedup_keys(feed_url=feed_url, guid=entry.guid, url=entry.url, title=entry.title)
    try:
        with conn.transaction():
            rows = conn.execute(
                "SELECT key_hash, key_type, first_seen_at FROM article_keys"
                " WHERE key_hash = ANY(%s) FOR UPDATE",
                ([key.key_hash for key in keys],),
            ).fetchall()
            existing = {key_hash: (key_type, first_seen) for key_hash, key_type, first_seen in rows}
            hits = [
                key_hash
                for key_hash, (key_type, first_seen) in existing.items()
                if key_type != "title" or first_seen >= now - TITLE_KEY_WINDOW
            ]
            if hits:
                conn.execute(
                    "UPDATE article_keys SET last_seen_at = %s WHERE key_hash = ANY(%s)",
                    (now, hits),
                )
                return None

            summary = summarize_safely(summarizer or PlainSummarizer(), entry)
            row = conn.execute(
                "INSERT INTO articles (feed_url, url, title, rss_summary, published_at,"
                " first_seen_at, matched_keywords, summary, summary_status, delivery_status)"
                " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id",
                (
                    feed_url,
                    entry.url,
                    entry.title,
                    entry.summary_html,
                    entry.published_at,
                    now,
                    list(match.keywords),
                    summary.text,
                    summary.status,
                    "skipped" if seed else "pending",
                ),
            ).fetchone()
            assert row is not None
            article_id: int = row[0]

            for key in keys:
                if key.key_hash in existing:
                    # Only a stale title key gets here: hand it to the new article.
                    conn.execute(
                        "UPDATE article_keys"
                        " SET article_id = %s, first_seen_at = %s, last_seen_at = %s"
                        " WHERE key_hash = %s",
                        (article_id, now, now, key.key_hash),
                    )
                    continue
                inserted = conn.execute(
                    "INSERT INTO article_keys"
                    " (key_hash, key_type, article_id, first_seen_at, last_seen_at)"
                    " VALUES (%s, %s, %s, %s, %s) ON CONFLICT (key_hash) DO NOTHING",
                    (key.key_hash, key.key_type, article_id, now, now),
                )
                if inserted.rowcount != 1:
                    raise _KeyTaken(key.key_type)
    except _KeyTaken as exc:
        # The run lock makes this unreachable in normal operation; the rollback keeps it safe.
        log.warning("%s key for %s was stored concurrently; treated as a duplicate", exc, entry.url)
        return None
    return article_id
