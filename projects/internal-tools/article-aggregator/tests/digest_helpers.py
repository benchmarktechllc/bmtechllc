"""Shared fixtures for the digest and prune tests: database rows and a fake Discord."""

from __future__ import annotations

from collections.abc import Callable
from datetime import date, datetime, timedelta
from typing import Any

import httpx

from article_aggregator.config import AppConfig, FeedConfig
from article_aggregator.db.connection import Connection
from article_aggregator.db.feeds import sync_feeds
from article_aggregator.discord.client import DiscordError

from .conftest import NOW

BOT_ID = "bot-1"
CHANNEL = "channel-1"
DIGEST_DATE = date(2026, 11, 18)  # NOW is 09:00 EAT on this date
FEED_A = FeedConfig(name="Feed A", url="https://a.example.com/feed")
FEED_B = FeedConfig(name="Feed B", url="https://b.example.com/feed")


def config(*feeds: FeedConfig) -> AppConfig:
    return AppConfig(feeds=feeds or (FEED_A,), keywords=("kw",))


def down() -> httpx.MockTransport:
    """Every feed fails, so the digest's final poll stores nothing and the test controls the rows."""
    return httpx.MockTransport(lambda request: httpx.Response(500))


def add_feeds(conn: Connection, cfg: AppConfig) -> None:
    sync_feeds(conn, cfg.feeds, NOW)


def add_article(
    conn: Connection,
    n: int,
    *,
    feed: FeedConfig = FEED_A,
    keywords: tuple[str, ...] = ("kw",),
    first_seen: datetime = NOW,
    status: str = "pending",
    summary: str | None = None,
    summary_status: str = "pending",
) -> int:
    """Article `n`: lower numbers are newer, so rank order follows `n`.

    Without `summary_status`, the article looks like one stored before slice 2c."""
    row = conn.execute(
        "INSERT INTO articles (feed_url, url, title, rss_summary, published_at, first_seen_at,"
        " matched_keywords, delivery_status, summary, summary_status)"
        " VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id",
        (
            feed.url,
            f"https://example.com/{feed.name.replace(' ', '-')}/{n}",
            f"Article {n}",
            f"<p>Summary {n}</p>",
            NOW - timedelta(minutes=n),
            first_seen,
            list(keywords),
            status,
            summary,
            summary_status,
        ),
    ).fetchone()
    assert row is not None
    return int(row[0])


def scalar(conn: Connection, query: str, *params: object) -> Any:
    row = conn.execute(query, params).fetchone()  # type: ignore[call-overload]
    assert row is not None
    return row[0]


def message(message_id: str, payload: dict[str, Any], sent_at: datetime = NOW) -> dict[str, Any]:
    """A channel-history message as Discord returns it."""
    return {
        "id": message_id,
        "author": {"id": BOT_ID},
        "timestamp": sent_at.isoformat(),
        "content": payload.get("content", ""),
        "embeds": [{"url": e["url"]} for e in payload.get("embeds", []) if "url" in e],
    }


class FakeDiscord:
    """Records posts, keeps a channel history, and can fail on the Nth post."""

    def __init__(
        self,
        *,
        history: list[dict[str, Any]] | None = None,
        fail_on_post: int | None = None,
        on_post: Callable[[int], None] | None = None,
        first_id: int = 1000,
    ) -> None:
        self.history = list(history or [])  # oldest first
        self.sent: list[tuple[str, dict[str, Any]]] = []
        self.calls = 0
        self.fail_on_post = fail_on_post
        self.on_post = on_post
        self._next_id = first_id

    def post_message(self, channel_id: str, payload: dict[str, Any]) -> str:
        self.calls += 1
        if self.calls == self.fail_on_post:
            raise DiscordError("Discord API returned HTTP 500: boom")
        self._next_id += 1
        message_id = str(self._next_id)
        self.sent.append((channel_id, payload))
        self.history.append(message(message_id, payload))
        if self.on_post is not None:
            self.on_post(self.calls)
        return message_id

    def list_messages(self, channel_id: str, limit: int = 100) -> list[dict[str, Any]]:
        return list(reversed(self.history))[:limit]

    def bot_user_id(self) -> str:
        return BOT_ID

    def titles(self) -> list[str]:
        """Titles of the article messages sent, in order."""
        return [p["embeds"][0]["title"] for _, p in self.sent if "embeds" in p]

    def headers(self) -> list[str]:
        return [p["content"] for _, p in self.sent if "content" in p]
