"""Poll integration tests against fixture feeds. Need TEST_DATABASE_URL."""

from __future__ import annotations

from datetime import timedelta
from pathlib import Path

import httpx
import psycopg
import pytest

from article_aggregator import cli
from article_aggregator.config import AppConfig, FeedConfig
from article_aggregator.db.connection import RUN_LOCK_KEY, Connection
from article_aggregator.ingestion.collect import AllFeedsFailedError
from article_aggregator.poll import run_poll

from .conftest import NOW, fixture_bytes, integration_database_url

RSS = FeedConfig(name="RSS Fixture", url="https://news.example.com/feed")
ATOM = FeedConfig(name="Atom Fixture", url="https://atom.example.org/feed")
KEYWORDS = ("ransomware", "zero day", "data breach", "supply chain attack")
FIXTURE_FOR_HOST = {"news.example.com": "rss2.xml", "atom.example.org": "atom.xml"}


def transport(requested: list[str] | None = None) -> httpx.MockTransport:
    def handler(request: httpx.Request) -> httpx.Response:
        if requested is not None:
            requested.append(request.url.host)
        return httpx.Response(200, content=fixture_bytes(FIXTURE_FOR_HOST[request.url.host]))

    return httpx.MockTransport(handler)


def config(*feeds: FeedConfig) -> AppConfig:
    return AppConfig(feeds=feeds, keywords=KEYWORDS)


def count(conn: Connection, query: str) -> int:
    row = conn.execute(query).fetchone()  # type: ignore[arg-type]
    assert row is not None
    return int(row[0])


def test_poll_stores_matches_once(db: Connection) -> None:
    result = run_poll(config(RSS, ATOM), db, now=NOW, transport=transport())
    assert result is not None
    # Poll has no 24 h window: the old and the undated matches are stored too.
    assert (result.feeds_ok, result.feeds_failed, result.entries_seen) == (2, 0, 7)
    assert (result.matched, result.new, result.duplicates) == (5, 5, 0)
    assert count(db, "SELECT count(*) FROM articles WHERE delivery_status = 'pending'") == 5
    assert count(db, "SELECT count(*) FROM articles WHERE published_at IS NULL") == 1

    again = run_poll(config(RSS, ATOM), db, now=NOW + timedelta(hours=2), transport=transport())
    assert again is not None
    assert (again.matched, again.new, again.duplicates) == (5, 0, 5)
    assert count(db, "SELECT count(*) FROM articles") == 5


def test_poll_seed_stores_everything_as_skipped(db: Connection) -> None:
    run_poll(config(RSS, ATOM), db, now=NOW, seed=True, transport=transport())
    assert count(db, "SELECT count(*) FROM articles WHERE delivery_status = 'skipped'") == 5
    assert count(db, "SELECT count(*) FROM articles WHERE delivery_status = 'pending'") == 0


def test_removed_feed_is_marked_not_polled_and_keeps_articles(db: Connection) -> None:
    run_poll(config(RSS, ATOM), db, now=NOW, transport=transport())

    requested: list[str] = []
    later = NOW + timedelta(hours=2)
    result = run_poll(config(RSS), db, now=later, transport=transport(requested))
    assert result is not None and result.removed_feeds == [ATOM.url]
    assert requested == ["news.example.com"]
    row = db.execute("SELECT removed_at FROM feeds WHERE url = %s", (ATOM.url,)).fetchone()
    assert row == (later,)
    assert count(db, f"SELECT count(*) FROM articles WHERE feed_url = '{ATOM.url}'") == 1

    # Re-adding the feed clears removed_at; its old article is still a duplicate.
    result = run_poll(config(RSS, ATOM), db, now=later, transport=transport())
    assert result is not None and result.new == 0
    row = db.execute("SELECT removed_at FROM feeds WHERE url = %s", (ATOM.url,)).fetchone()
    assert row == (None,)


def test_disabled_feed_is_kept_but_not_polled(db: Connection) -> None:
    disabled = FeedConfig(name="Atom Fixture", url=ATOM.url, enabled=False)
    requested: list[str] = []
    run_poll(config(RSS, disabled), db, now=NOW, transport=transport(requested))
    assert requested == ["news.example.com"]
    row = db.execute("SELECT enabled, removed_at FROM feeds WHERE url = %s", (ATOM.url,)).fetchone()
    assert row == (False, None)


def test_poll_exits_quietly_when_the_lock_is_held(db: Connection) -> None:
    holder = psycopg.connect(integration_database_url(), autocommit=True)
    try:
        holder.execute("SELECT pg_advisory_lock(%s)", (RUN_LOCK_KEY,))

        def no_network(request: httpx.Request) -> httpx.Response:
            raise AssertionError("poll fetched while the lock was held")

        result = run_poll(config(RSS, ATOM), db, now=NOW, transport=httpx.MockTransport(no_network))
        assert result is None
        assert count(db, "SELECT count(*) FROM feeds") == 0
    finally:
        holder.close()
    # The lock is free again, so the next poll runs.
    assert run_poll(config(RSS, ATOM), db, now=NOW, transport=transport()) is not None


def test_poll_releases_the_lock_after_running(db: Connection) -> None:
    run_poll(config(RSS, ATOM), db, now=NOW, transport=transport())
    with psycopg.connect(integration_database_url(), autocommit=True) as other:
        row = other.execute("SELECT pg_try_advisory_lock(%s)", (RUN_LOCK_KEY,)).fetchone()
        assert row == (True,)


def test_poll_fails_when_every_feed_fails(db: Connection) -> None:
    broken = httpx.MockTransport(lambda request: httpx.Response(503))
    with pytest.raises(AllFeedsFailedError, match="nothing stored"):
        run_poll(config(RSS, ATOM), db, now=NOW, transport=broken)
    assert count(db, "SELECT count(*) FROM articles") == 0


@pytest.mark.parametrize("command", [["poll"], ["migrate"]])
def test_cli_requires_database_url(command: list[str], config_dir: Path) -> None:
    args = [*command, "--config-dir", str(config_dir)] if command == ["poll"] else command
    assert cli.main(args, env={}) == cli.EXIT_CONFIG


def test_cli_poll_rejects_bad_config(tmp_path: Path) -> None:
    assert cli.main(["poll", "--config-dir", str(tmp_path)], env={"DATABASE_URL": "x"}) == 2


def test_cli_poll_reports_an_unreachable_database(config_dir: Path) -> None:
    env = {"DATABASE_URL": "postgresql://nobody@127.0.0.1:1/none?connect_timeout=1"}
    assert cli.main(["poll", "--config-dir", str(config_dir)], env=env) == cli.EXIT_FAILED
