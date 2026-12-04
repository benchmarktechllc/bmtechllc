"""Prune (SPEC.md *Digest procedure*, step 6): old dedup state goes, live state stays."""

from __future__ import annotations

from datetime import datetime, timedelta

import psycopg
import pytest

from article_aggregator.db import digests as dg
from article_aggregator.db.connection import Connection

from .conftest import NOW
from .digest_helpers import (
    DIGEST_DATE,
    FEED_A,
    FEED_B,
    FakeDiscord,
    add_article,
    add_feeds,
    config,
    scalar,
)
from .test_digest import run

KEY_COUNTER = iter(range(10_000))


def add_key(conn: Connection, article_id: int, *, first_seen: datetime, last_seen: datetime) -> str:
    key_hash = f"{next(KEY_COUNTER):064x}"
    conn.execute(
        "INSERT INTO article_keys (key_hash, key_type, article_id, first_seen_at, last_seen_at)"
        " VALUES (%s, 'url', %s, %s, %s)",
        (key_hash, article_id, first_seen, last_seen),
    )
    return key_hash


def key_exists(conn: Connection, key_hash: str) -> bool:
    return bool(scalar(conn, "SELECT count(*) FROM article_keys WHERE key_hash = %s", key_hash))


def article_exists(conn: Connection, article_id: int) -> bool:
    return bool(scalar(conn, "SELECT count(*) FROM articles WHERE id = %s", article_id))


def days(n: int) -> timedelta:
    return timedelta(days=n)


def test_a_key_last_seen_91_days_ago_goes_and_a_long_lived_but_recent_one_stays(
    db: Connection,
) -> None:
    add_feeds(db, config())
    article = add_article(db, 1, status="skipped", first_seen=NOW - days(200))
    stale = add_key(db, article, first_seen=NOW - days(100), last_seen=NOW - days(91))
    recent = add_key(db, article, first_seen=NOW - days(200), last_seen=NOW - days(1))

    result = dg.prune(db, NOW)

    assert result.keys == 1
    assert not key_exists(db, stale)
    assert key_exists(db, recent)


def test_an_old_unreferenced_article_goes_but_a_referenced_one_stays(db: Connection) -> None:
    add_feeds(db, config())
    unreferenced = add_article(db, 1, status="skipped", first_seen=NOW - days(120))
    referenced = add_article(db, 2, status="posted", first_seen=NOW - days(120))
    add_key(db, referenced, first_seen=NOW - days(120), last_seen=NOW - days(2))
    young = add_article(db, 3, status="skipped", first_seen=NOW - days(10))

    result = dg.prune(db, NOW)

    assert result.articles == 1
    assert not article_exists(db, unreferenced)
    assert article_exists(db, referenced) and article_exists(db, young)


def test_a_91_day_old_pending_article_is_not_deleted(db: Connection) -> None:
    add_feeds(db, config())
    pending = add_article(db, 1, status="pending", first_seen=NOW - days(91))

    dg.prune(db, NOW)

    assert article_exists(db, pending)


def test_a_removed_feed_goes_only_when_it_has_no_articles(db: Connection) -> None:
    add_feeds(db, config(FEED_A, FEED_B))
    add_article(db, 1, feed=FEED_B)
    db.execute("UPDATE feeds SET removed_at = %s", (NOW,))
    live = FEED_A.url
    db.execute("UPDATE feeds SET removed_at = NULL WHERE url = %s", (live,))
    db.execute(
        "INSERT INTO feeds (url, name, removed_at) VALUES ('https://gone.example/f', 'G', %s)",
        (NOW,),
    )

    result = dg.prune(db, NOW)

    assert result.feeds == 1
    urls = {row[0] for row in db.execute("SELECT url FROM feeds").fetchall()}
    assert urls == {FEED_A.url, FEED_B.url}  # B is removed but still has an article


def test_the_digest_prunes_at_the_end(db: Connection) -> None:
    add_feeds(db, config())
    old = add_article(db, 1, status="skipped", first_seen=NOW - days(120))
    stale = add_key(db, old, first_seen=NOW - days(120), last_seen=NOW - days(100))
    add_article(db, 2)

    run(db, FakeDiscord())

    assert not key_exists(db, stale)
    assert not article_exists(db, old)


def test_a_prune_error_leaves_the_digest_posted(
    db: Connection, monkeypatch: pytest.MonkeyPatch
) -> None:
    add_feeds(db, config())
    add_article(db, 1)

    def broken(conn: Connection, now: datetime) -> None:
        raise psycopg.OperationalError("prune blew up")

    monkeypatch.setattr(dg, "prune", broken)
    discord = FakeDiscord()

    result = run(db, discord)

    assert result.status == "posted" and discord.calls == 2
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "posted"
