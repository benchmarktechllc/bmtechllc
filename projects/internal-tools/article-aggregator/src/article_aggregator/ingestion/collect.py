"""Fetch and parse every enabled feed. Shared by `digest` and `poll`."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Sequence
from dataclasses import dataclass

import httpx

from article_aggregator.config import FeedConfig
from article_aggregator.ingestion.fetch import fetch_feeds
from article_aggregator.ingestion.models import Entry
from article_aggregator.ingestion.parse import FeedParseError, parse_feed

log = logging.getLogger(__name__)


class AllFeedsFailedError(Exception):
    pass


@dataclass(frozen=True)
class FeedEntries:
    feed: FeedConfig
    entries: list[Entry]


@dataclass(frozen=True)
class Collected:
    """Parsed entries from the feeds that worked, in config order."""

    feeds: list[FeedEntries]
    failed: int

    @property
    def entries(self) -> list[Entry]:
        return [entry for feed in self.feeds for entry in feed.entries]


def collect_entries(
    feeds: Sequence[FeedConfig], *, transport: httpx.AsyncBaseTransport | None = None
) -> Collected:
    """Fetch and parse `feeds`. A feed that fails to fetch or parse is logged and counted."""
    results = asyncio.run(fetch_feeds(feeds, transport=transport))
    ok: list[FeedEntries] = []
    failed = 0
    for fetched in results:
        if fetched.content is None:
            failed += 1
            continue
        try:
            ok.append(FeedEntries(fetched.feed, parse_feed(fetched.content, fetched.feed.name)))
        except FeedParseError as exc:
            failed += 1
            log.warning("%s", exc)
    return Collected(feeds=ok, failed=failed)
