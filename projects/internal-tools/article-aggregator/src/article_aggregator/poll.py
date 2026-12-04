"""Poll: fetch every enabled feed, keep keyword matches, and store each new one once.

Runs between digests, and once more at the start of each digest (slice 2b).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime

import httpx

from article_aggregator.config import AppConfig
from article_aggregator.db.connection import Connection, try_run_lock
from article_aggregator.db.feeds import sync_feeds
from article_aggregator.db.store import store_match
from article_aggregator.ingestion.collect import AllFeedsFailedError, collect_entries
from article_aggregator.ingestion.match import KeywordMatcher
from article_aggregator.summarizer import Summarizer

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class PollResult:
    feeds_ok: int
    feeds_failed: int
    entries_seen: int
    matched: int
    new: int
    duplicates: int
    removed_feeds: list[str]
    seeded: bool = False


def run_poll(
    config: AppConfig,
    conn: Connection,
    *,
    now: datetime,
    seed: bool = False,
    summarizer: Summarizer | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> PollResult | None:
    """Poll once. Returns None, having written nothing, if another run holds the run lock.

    With `seed`, new matches are stored as `skipped`: dedup history that is never posted. An
    empty `articles` table (first deploy, or after database loss) seeds automatically, so years
    of old matches are never queued for the digest.
    """
    with try_run_lock(conn) as acquired:
        if not acquired:
            log.info("another poll or digest holds the run lock; nothing to do")
            return None

        if not seed and _articles_table_is_empty(conn):
            log.warning(
                "the articles table is empty: storing this poll's matches as skipped"
                " (automatic seed), so old matches are not posted"
            )
            seed = True

        removed = sync_feeds(conn, config.feeds, now)
        for url in removed:
            log.info("feed %s is no longer in the config; marked removed", url)

        feeds = config.enabled_feeds
        collected = collect_entries(feeds, transport=transport)
        if collected.failed == len(feeds):
            raise AllFeedsFailedError(f"all {collected.failed} enabled feeds failed; nothing stored")

        matcher = KeywordMatcher(config.keywords)
        matched = new = 0
        for feed_entries in collected.feeds:
            for match in matcher.filter(feed_entries.entries):
                matched += 1
                article_id = store_match(
                    conn,
                    feed_url=feed_entries.feed.url,
                    match=match,
                    now=now,
                    seed=seed,
                    summarizer=summarizer,
                )
                if article_id is not None:
                    new += 1

    result = PollResult(
        feeds_ok=len(feeds) - collected.failed,
        feeds_failed=collected.failed,
        entries_seen=len(collected.entries),
        matched=matched,
        new=new,
        duplicates=matched - new,
        removed_feeds=removed,
        seeded=seed,
    )
    log.info(
        "poll%s: feeds ok=%d failed=%d, entries=%d, matched=%d, new=%d, duplicates=%d",
        " (seed)" if seed else "",
        result.feeds_ok,
        result.feeds_failed,
        result.entries_seen,
        result.matched,
        result.new,
        result.duplicates,
    )
    return result


def _articles_table_is_empty(conn: Connection) -> bool:
    row = conn.execute("SELECT NOT EXISTS (SELECT 1 FROM articles)").fetchone()
    return bool(row and row[0])
