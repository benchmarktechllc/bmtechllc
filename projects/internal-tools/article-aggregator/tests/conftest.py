from __future__ import annotations

import os
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from psycopg import sql

from article_aggregator.db.connection import Connection
from article_aggregator.db.migrate import apply_migrations
from article_aggregator.ingestion.models import Entry, Match

FIXTURES = Path(__file__).parent / "fixtures"
MIGRATIONS = Path(__file__).parent.parent / "migrations"
# Integration tests use their own variable so they can never run against the real DATABASE_URL.
TEST_DATABASE_URL_VAR = "TEST_DATABASE_URL"

# 09:00 EAT on 2026-11-18; the fixture feeds are dated relative to this.
NOW = datetime(2026, 11, 18, 6, 0, tzinfo=UTC)


def fixture_bytes(name: str) -> bytes:
    return (FIXTURES / name).read_bytes()


def make_entry(
    title: str = "Title",
    *,
    url: str = "https://example.com/a",
    summary_html: str = "",
    guid: str | None = None,
    published_at: datetime | None = NOW,
    feed_name: str = "Feed",
) -> Entry:
    return Entry(
        title=title,
        url=url,
        guid=guid,
        summary_html=summary_html,
        published_at=published_at,
        feed_name=feed_name,
    )


def make_match(keywords: tuple[str, ...] = ("kw",), **entry_kwargs: object) -> Match:
    return Match(entry=make_entry(**entry_kwargs), keywords=keywords)  # type: ignore[arg-type]


@pytest.fixture
def config_dir(tmp_path: Path) -> Path:
    (tmp_path / "feeds.yaml").write_text(
        "- name: RSS Fixture\n  url: https://news.example.com/feed\n"
        "- name: Atom Fixture\n  url: https://atom.example.org/feed\n"
        "- name: Disabled\n  url: https://disabled.example.net/feed\n  enabled: false\n",
        encoding="utf-8",
    )
    (tmp_path / "keywords.yaml").write_text(
        "- ransomware\n- zero day\n- data breach\n- supply chain attack\n", encoding="utf-8"
    )
    return tmp_path


def integration_database_url() -> str:
    url = os.environ.get(TEST_DATABASE_URL_VAR, "").strip()
    if not url:
        if os.environ.get("CI"):
            pytest.fail(f"{TEST_DATABASE_URL_VAR} must be set in CI")
        pytest.skip(f"{TEST_DATABASE_URL_VAR} is not set")
    return url


@pytest.fixture
def empty_db() -> Iterator[Connection]:
    """A connection whose search_path is a fresh, empty schema, dropped after the test."""
    url = integration_database_url()
    schema = sql.Identifier(f"aa_test_{uuid4().hex[:12]}")
    with psycopg.connect(url, autocommit=True) as admin:
        admin.execute(sql.SQL("CREATE SCHEMA {}").format(schema))
        try:
            with psycopg.connect(url, autocommit=True) as conn:
                conn.execute(sql.SQL("SET search_path TO {}").format(schema))
                yield conn
        finally:
            admin.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(schema))


@pytest.fixture
def db(empty_db: Connection) -> Connection:
    apply_migrations(empty_db, MIGRATIONS)
    return empty_db
