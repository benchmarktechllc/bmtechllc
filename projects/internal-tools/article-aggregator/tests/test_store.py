"""Dedup integration tests (SPEC.md *Dedup keys*). Need TEST_DATABASE_URL."""

from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from article_aggregator.config import FeedConfig
from article_aggregator.db.connection import Connection
from article_aggregator.db.feeds import sync_feeds
from article_aggregator.db.store import store_match
from article_aggregator.ingestion.models import Match
from article_aggregator.ingestion.normalize import normalize_title, normalize_url, sha256_hex

from .conftest import NOW, make_entry

FEED_A = "https://a.example/feed"
FEED_B = "https://b.example/feed"
LONG_TITLE = "Microsoft Patch Tuesday security updates released"


@pytest.fixture
def conn(db: Connection) -> Connection:
    feeds = [FeedConfig(name="A", url=FEED_A), FeedConfig(name="B", url=FEED_B)]
    sync_feeds(db, feeds, NOW)
    return db


def match(**entry_kwargs: object) -> Match:
    return Match(entry=make_entry(**entry_kwargs), keywords=("kw",))  # type: ignore[arg-type]


def article_count(conn: Connection) -> int:
    row = conn.execute("SELECT count(*) FROM articles").fetchone()
    assert row is not None
    return int(row[0])


def key_row(conn: Connection, key_hash: str) -> tuple[int, datetime, datetime]:
    row = conn.execute(
        "SELECT article_id, first_seen_at, last_seen_at FROM article_keys WHERE key_hash = %s",
        (key_hash,),
    ).fetchone()
    assert row is not None
    return row[0], row[1], row[2]


def test_new_article_is_stored_with_its_keys(conn: Connection) -> None:
    article_id = store_match(
        conn,
        feed_url=FEED_A,
        match=Match(
            entry=make_entry(LONG_TITLE, url="https://x.com/1", guid="g1", summary_html="<p>s</p>"),
            keywords=("patch", "security"),
        ),
        now=NOW,
    )
    assert article_id is not None
    row = conn.execute(
        "SELECT feed_url, url, title, rss_summary, matched_keywords, delivery_status,"
        " summary_status, digest_id, first_seen_at FROM articles WHERE id = %s",
        (article_id,),
    ).fetchone()
    assert row == (
        FEED_A, "https://x.com/1", LONG_TITLE, "<p>s</p>", ["patch", "security"],
        "pending", "rss_summary", None, NOW,  # summarized as it is stored (slice 2c)
    )
    keys = conn.execute(
        "SELECT key_type FROM article_keys WHERE article_id = %s ORDER BY key_type", (article_id,)
    ).fetchall()
    assert [k for (k,) in keys] == ["guid", "title", "url"]


def test_same_story_from_two_feeds_is_stored_once(conn: Connection) -> None:
    first = store_match(
        conn, feed_url=FEED_A, match=match(url="https://www.x.com/story/?utm_source=a", guid="a-1"),
        now=NOW,
    )
    later = NOW + timedelta(hours=2)
    second = store_match(
        conn, feed_url=FEED_B, match=match(url="http://x.com/story", guid="b-77"), now=later
    )
    assert first is not None
    assert second is None
    assert article_count(conn) == 1
    # The url key was the hit, so its last_seen_at moved on.
    assert key_row(conn, sha256_hex(normalize_url("https://x.com/story"))) == (first, NOW, later)
    # Feed B's guid key is not added: a hit skips the entry entirely.
    guid_b = sha256_hex(f"{FEED_B}\nb-77")
    assert conn.execute("SELECT 1 FROM article_keys WHERE key_hash = %s", (guid_b,)).fetchone() is None


def test_repolling_a_feed_stores_nothing_and_refreshes_every_key(conn: Connection) -> None:
    entry = match(title=LONG_TITLE, url="https://x.com/1", guid="g1")
    article_id = store_match(conn, feed_url=FEED_A, match=entry, now=NOW)
    later = NOW + timedelta(hours=2)
    assert store_match(conn, feed_url=FEED_A, match=entry, now=later) is None
    assert article_count(conn) == 1
    rows = conn.execute(
        "SELECT key_type, first_seen_at, last_seen_at FROM article_keys WHERE article_id = %s",
        (article_id,),
    ).fetchall()
    assert sorted(rows) == [("guid", NOW, later), ("title", NOW, later), ("url", NOW, later)]


def test_guid_only_match_is_a_duplicate(conn: Connection) -> None:
    store_match(conn, feed_url=FEED_A, match=match(title="Short", url="https://x.com/1", guid="g1"),
                now=NOW)
    # The publisher changed the link and the title but kept the guid.
    again = match(title="Renamed", url="https://x.com/renamed", guid="g1")
    assert store_match(conn, feed_url=FEED_A, match=again, now=NOW + timedelta(hours=2)) is None
    assert article_count(conn) == 1


def test_same_guid_in_two_feeds_is_two_articles(conn: Connection) -> None:
    a = store_match(conn, feed_url=FEED_A, match=match(url="https://a.example/1", guid="1"), now=NOW)
    b = store_match(conn, feed_url=FEED_B, match=match(url="https://b.example/1", guid="1"), now=NOW)
    assert a is not None and b is not None and a != b
    assert article_count(conn) == 2


def test_long_title_within_seven_days_is_a_duplicate(conn: Connection) -> None:
    store_match(conn, feed_url=FEED_A, match=match(title=LONG_TITLE, url="https://x.com/1"), now=NOW)
    again = match(title=f"{LONG_TITLE} - The Verge", url="https://y.com/other")
    assert store_match(conn, feed_url=FEED_B, match=again, now=NOW + timedelta(days=6)) is None
    assert article_count(conn) == 1


def test_long_title_after_eight_days_is_new_and_takes_the_key(conn: Connection) -> None:
    old = store_match(
        conn, feed_url=FEED_A, match=match(title=LONG_TITLE, url="https://x.com/oct"), now=NOW
    )
    later = NOW + timedelta(days=8)
    new = store_match(
        conn, feed_url=FEED_A, match=match(title=LONG_TITLE, url="https://x.com/nov"), now=later
    )
    assert old is not None and new is not None and new != old
    assert article_count(conn) == 2
    assert key_row(conn, sha256_hex(normalize_title(LONG_TITLE))) == (new, later, later)
    # The old article keeps its url key, so it is still caught by url.
    assert key_row(conn, sha256_hex("x.com/oct"))[0] == old


def test_stale_title_key_is_not_refreshed_by_a_hit_on_another_key(conn: Connection) -> None:
    old = store_match(
        conn, feed_url=FEED_A, match=match(title=LONG_TITLE, url="https://x.com/1"), now=NOW
    )
    later = NOW + timedelta(days=8)
    # Same url (a hit), same long title (stale): skipped, and only the url key is refreshed.
    assert store_match(
        conn, feed_url=FEED_A, match=match(title=LONG_TITLE, url="https://x.com/1"), now=later
    ) is None
    assert key_row(conn, sha256_hex("x.com/1")) == (old, NOW, later)
    assert key_row(conn, sha256_hex(normalize_title(LONG_TITLE))) == (old, NOW, NOW)


def test_short_titles_never_dedup(conn: Connection) -> None:
    store_match(conn, feed_url=FEED_A, match=match(title="Weekly roundup", url="https://x.com/1"),
                now=NOW)
    store_match(conn, feed_url=FEED_A, match=match(title="Weekly roundup", url="https://x.com/2"),
                now=NOW)
    assert article_count(conn) == 2


def test_seed_stores_as_skipped(conn: Connection) -> None:
    article_id = store_match(conn, feed_url=FEED_A, match=match(), now=NOW, seed=True)
    row = conn.execute(
        "SELECT delivery_status FROM articles WHERE id = %s", (article_id,)
    ).fetchone()
    assert row == ("skipped",)
