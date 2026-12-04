"""Slice 2b: the digest reads the database and posts each article exactly once."""

from __future__ import annotations

from contextlib import nullcontext
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx
import psycopg
import pytest

from article_aggregator import cli
from article_aggregator.config import AppConfig, FeedConfig
from article_aggregator.db import digests as dg
from article_aggregator.db.connection import (
    Connection,
    RunLockTimeoutError,
    run_lock,
    try_run_lock,
)
from article_aggregator.db.digests import DigestArticle
from article_aggregator.digest import (
    DigestDateError,
    PartialPostError,
    preview_digest,
    rank_snapshot,
    resolve_digest_date,
    run_digest,
)
from article_aggregator.poll import run_poll

from .conftest import NOW, fixture_bytes, integration_database_url
from .digest_helpers import (
    CHANNEL,
    DIGEST_DATE,
    FEED_A,
    FEED_B,
    FakeDiscord,
    add_article,
    add_feeds,
    config,
    down,
    message,
    scalar,
)

NEXT_DAY = NOW + timedelta(days=1)


def run(
    conn: Connection,
    discord: FakeDiscord,
    cfg: AppConfig | None = None,
    *,
    now: datetime = NOW,
    digest_date: date = DIGEST_DATE,
    transport: httpx.AsyncBaseTransport | None = None,
    lock_timeout: float = 5.0,
) -> Any:
    return run_digest(
        cfg or config(),
        conn,
        now=now,
        digest_date=digest_date,
        discord=discord,
        channel_id=CHANNEL,
        transport=transport or down(),
        lock_timeout=lock_timeout,
    )


def statuses(conn: Connection) -> dict[int, str]:
    rows = conn.execute("SELECT id, delivery_status FROM articles").fetchall()
    return {article_id: status for article_id, status in rows}


# --- date rules (no database) -------------------------------------------------------------

EAT = timedelta(hours=3)


def at_eat(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime(day.year, day.month, day.day, hour, minute, tzinfo=UTC) - EAT


def test_a_run_at_0853_eat_for_today_is_accepted() -> None:
    assert resolve_digest_date(at_eat(DIGEST_DATE, 8, 53), None) == DIGEST_DATE


def test_0830_exactly_is_accepted() -> None:
    assert resolve_digest_date(at_eat(DIGEST_DATE, 8, 30), DIGEST_DATE) == DIGEST_DATE


def test_a_run_at_0030_eat_for_today_is_refused_and_suggests_yesterday() -> None:
    with pytest.raises(DigestDateError, match="--date 2026-11-17"):
        resolve_digest_date(at_eat(DIGEST_DATE, 0, 30), None)
    with pytest.raises(DigestDateError, match="before 08:30"):
        resolve_digest_date(at_eat(DIGEST_DATE, 8, 29), DIGEST_DATE)


def test_a_future_date_is_refused() -> None:
    with pytest.raises(DigestDateError, match="future"):
        resolve_digest_date(at_eat(DIGEST_DATE, 9), DIGEST_DATE + timedelta(days=1))


def test_a_manual_rerun_of_yesterday_is_allowed_at_any_time() -> None:
    yesterday = DIGEST_DATE - timedelta(days=1)
    assert resolve_digest_date(at_eat(DIGEST_DATE, 0, 30), yesterday) == yesterday


def test_a_scheduled_run_that_starts_late_after_midnight_uses_yesterday() -> None:
    assert resolve_digest_date(at_eat(DIGEST_DATE, 3, 28), None, scheduled=True) == (
        DIGEST_DATE - timedelta(days=1)
    )
    assert resolve_digest_date(at_eat(DIGEST_DATE, 8, 53), None, scheduled=True) == DIGEST_DATE


# --- ranking (no database) ----------------------------------------------------------------


def snapshot_article(
    article_id: int,
    *,
    keywords: tuple[str, ...] = ("a",),
    published: datetime | None = NOW,
    first_seen: datetime = NOW,
    url: str = "https://example.com/x",
) -> DigestArticle:
    return DigestArticle(
        article_id, "Feed", url, f"t{article_id}", "", published, first_seen, keywords, None
    )


def test_rank_by_distinct_keywords_then_newest_then_normalized_url() -> None:
    articles = [
        snapshot_article(1, keywords=("a", "a")),  # one distinct keyword (a repeat counts once)
        snapshot_article(2, keywords=("a", "b")),  # two distinct: first
        snapshot_article(3, published=NOW - timedelta(hours=1)),  # older than 1
        snapshot_article(4, url="https://www.b.example.com/p?utm_source=x"),  # b.example.com/p
        snapshot_article(5, url="https://a.example.com/p"),  # ties with 4 on time: a before b
    ]
    # 2 has two distinct keywords. 1, 4 and 5 tie on keywords and time, so the normalized URL
    # decides: a.example.com/p < b.example.com/p < example.com/x. 3 is older, so it is last.
    assert [a.id for a in rank_snapshot(articles)] == [2, 5, 4, 1, 3]


def test_rank_uses_first_seen_when_there_is_no_published_date() -> None:
    undated_new = snapshot_article(1, published=None, first_seen=NOW)
    dated_old = snapshot_article(2, published=NOW - timedelta(days=1))
    assert [a.id for a in rank_snapshot([dated_old, undated_new])] == [1, 2]


# --- the digest procedure -----------------------------------------------------------------


def test_running_the_digest_twice_on_the_same_date_posts_once(db: Connection) -> None:
    cfg = config()
    add_feeds(db, cfg)
    for n in (1, 2, 3):
        add_article(db, n)
    discord = FakeDiscord()

    first = run(db, discord, cfg)
    second = run(db, discord, cfg)

    assert (first.status, first.shown, first.messages_sent) == ("posted", 3, 4)
    assert second.already_done and second.messages_sent == 0
    assert discord.calls == 4
    assert discord.headers() == ["**Digest 2026-11-18** · 3 articles"]
    assert discord.titles() == ["Article 1", "Article 2", "Article 3"]
    assert scalar(db, "SELECT count(*) FROM digests") == 1


def test_thirteen_articles_ten_posted_three_skipped_none_repeated_next_day(
    db: Connection,
) -> None:
    cfg = config()
    add_feeds(db, cfg)
    ids = [add_article(db, n) for n in range(1, 14)]
    discord = FakeDiscord()

    result = run(db, discord, cfg)

    assert (result.shown, result.retired) == (10, 3)
    state = statuses(db)
    assert [state[i] for i in ids[:10]] == ["posted"] * 10
    assert [state[i] for i in ids[10:]] == ["skipped"] * 3
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "posted" and row.ranked_article_ids == ids
    assert scalar(db, "SELECT article_count FROM digests") == 10
    assert scalar(db, "SELECT count(*) FROM articles WHERE discord_message_id IS NOT NULL") == 10

    add_article(db, 14)
    next_day = FakeDiscord()
    run(db, next_day, cfg, now=NEXT_DAY, digest_date=DIGEST_DATE + timedelta(days=1))
    assert next_day.titles() == ["Article 14"]


def test_a_capped_feed_leaves_its_overflow_skipped_even_with_fewer_than_ten_posted(
    db: Connection,
) -> None:
    capped = FeedConfig(name="Feed A", url=FEED_A.url, max_per_digest=2)
    cfg = config(capped, FEED_B)
    add_feeds(db, cfg)
    for n in range(1, 6):
        add_article(db, n, feed=capped)  # newest five, all from the capped feed
    add_article(db, 6, feed=FEED_B)
    add_article(db, 7, feed=FEED_B)
    discord = FakeDiscord()

    result = run(db, discord, cfg)

    assert (result.shown, result.retired) == (4, 3)
    assert discord.titles() == ["Article 1", "Article 2", "Article 6", "Article 7"]
    assert scalar(db, "SELECT count(*) FROM articles WHERE delivery_status = 'skipped'") == 3
    assert scalar(db, "SELECT count(*) FROM articles WHERE delivery_status = 'pending'") == 0


def test_an_article_stored_after_the_snapshot_waits_for_the_next_digest(db: Connection) -> None:
    cfg = config()
    add_feeds(db, cfg)
    for n in (1, 2, 3):
        add_article(db, n)
    late: list[int] = []

    def concurrent_poll(call: int) -> None:
        if call == 2:  # while the digest is posting, a poll stores one more article
            late.append(add_article(db, 99))

    run(db, FakeDiscord(on_post=concurrent_poll), cfg)

    assert scalar(db, "SELECT delivery_status FROM articles WHERE id = %s", late[0]) == "pending"
    assert scalar(db, "SELECT digest_id IS NULL FROM articles WHERE id = %s", late[0]) is True
    next_day = FakeDiscord()
    run(db, next_day, cfg, now=NEXT_DAY, digest_date=DIGEST_DATE + timedelta(days=1))
    assert next_day.titles() == ["Article 99"]


def test_the_final_poll_adds_new_matches_to_the_snapshot(db: Connection) -> None:
    rss = FeedConfig(name="RSS Fixture", url="https://news.example.com/feed")
    atom = FeedConfig(name="Atom Fixture", url="https://atom.example.org/feed")
    cfg = AppConfig(
        feeds=(rss, atom), keywords=("ransomware", "zero day", "data breach", "supply chain attack")
    )
    add_feeds(db, config())
    add_article(db, 1)  # a stored article, so the poll is not an automatic seed
    files = {"news.example.com": "rss2.xml", "atom.example.org": "atom.xml"}
    transport = httpx.MockTransport(
        lambda request: httpx.Response(200, content=fixture_bytes(files[request.url.host]))
    )

    result = run(db, FakeDiscord(), cfg, transport=transport)

    assert result.shown == 6  # the stored article plus the five the fixture feeds match


def test_a_quiet_day_posts_nothing_and_a_rerun_does_not_post(db: Connection) -> None:
    add_feeds(db, config())
    discord = FakeDiscord()

    first = run(db, discord)
    again = run(db, discord)

    assert (first.status, again.status, again.already_done) == ("empty", "empty", True)
    assert discord.calls == 0
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "empty"


# --- interrupted and failed runs ----------------------------------------------------------


def start_posting(db: Connection, count: int = 10) -> tuple[list[int], list[str]]:
    """A snapshot row left in `posting`, as after a crash. Returns article ids and URLs."""
    add_feeds(db, config())
    ids = [add_article(db, n) for n in range(1, count + 1)]
    dg.create_snapshot(db, DIGEST_DATE, ids, NOW)
    urls = [scalar(db, "SELECT url FROM articles WHERE id = %s", i) for i in ids]
    return ids, urls


def test_a_crash_after_discord_accepted_five_messages_resumes_from_channel_history(
    db: Connection,
) -> None:
    ids, urls = start_posting(db)
    history = [message("500", {"content": "**Digest 2026-11-18** · 10 articles"})]
    history += [message(str(501 + i), {"embeds": [{"url": urls[i]}]}) for i in range(4)]
    discord = FakeDiscord(history=history)

    result = run(db, discord)

    assert result.resumed and result.messages_sent == 6
    assert discord.headers() == []  # the header is not posted again
    assert discord.titles() == [f"Article {n}" for n in range(5, 11)]
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "posted" and row.header_message_id == "500"
    recorded = [scalar(db, "SELECT discord_message_id FROM articles WHERE id = %s", i) for i in ids]
    assert recorded[:4] == ["501", "502", "503", "504"]
    assert all(r is not None for r in recorded)
    assert scalar(db, "SELECT count(*) FROM digests") == 1


def test_a_crash_with_nothing_in_channel_history_posts_everything_once(db: Connection) -> None:
    start_posting(db)
    discord = FakeDiscord()

    result = run(db, discord)

    assert result.resumed and result.messages_sent == 11
    assert len(discord.headers()) == 1
    assert discord.titles() == [f"Article {n}" for n in range(1, 11)]


def test_history_from_other_authors_or_other_days_is_ignored(db: Connection) -> None:
    _, urls = start_posting(db, count=2)
    stranger = message("600", {"content": "Digest 2026-11-18 (not ours)"})
    stranger["author"] = {"id": "someone-else"}
    yesterday = message("601", {"embeds": [{"url": urls[0]}]}, NOW - timedelta(days=2))
    discord = FakeDiscord(history=[stranger, yesterday])

    result = run(db, discord)

    assert result.messages_sent == 3  # header and both articles


def test_a_discord_error_on_the_seventh_article_fails_the_row_and_a_rerun_resumes(
    db: Connection,
) -> None:
    add_feeds(db, config())
    ids = [add_article(db, n) for n in range(1, 11)]
    first = FakeDiscord(fail_on_post=8)  # call 1 is the header, call 8 the seventh article

    with pytest.raises(PartialPostError, match="posted 7 of 11 digest messages") as caught:
        run(db, first)

    assert (caught.value.posted, caught.value.total) == (7, 11)
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "failed"
    have_id = [
        scalar(db, "SELECT discord_message_id IS NOT NULL FROM articles WHERE id = %s", i)
        for i in ids
    ]
    assert have_id == [True] * 6 + [False] * 4

    rerun = FakeDiscord(history=first.history, first_id=2000)
    result = run(db, rerun)

    assert result.resumed and result.messages_sent == 4
    assert rerun.headers() == []  # no second header
    assert rerun.titles() == ["Article 7", "Article 8", "Article 9", "Article 10"]
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "posted"
    assert scalar(db, "SELECT count(*) FROM articles WHERE delivery_status = 'posted'") == 10


def test_a_failure_on_the_header_posts_nothing_and_a_rerun_posts_everything(
    db: Connection,
) -> None:
    add_feeds(db, config())
    add_article(db, 1)

    with pytest.raises(PartialPostError, match="posted 0 of 2"):
        run(db, FakeDiscord(fail_on_post=1))

    rerun = FakeDiscord()
    run(db, rerun)
    assert len(rerun.headers()) == 1 and rerun.titles() == ["Article 1"]


# --- the run lock -------------------------------------------------------------------------


def test_poll_exits_without_writing_while_the_digest_holds_the_lock(db: Connection) -> None:
    with run_lock(db), psycopg.connect(integration_database_url(), autocommit=True) as other:
        result = run_poll(config(), other, now=NOW, transport=down())
    assert result is None


def test_the_digest_gives_up_when_the_lock_stays_held(db: Connection) -> None:
    add_feeds(db, config())
    with psycopg.connect(integration_database_url(), autocommit=True) as holder:
        with try_run_lock(holder) as acquired:
            assert acquired
            with pytest.raises(RunLockTimeoutError, match="still holds the run lock"):
                run(db, FakeDiscord(), lock_timeout=0.2)
    assert dg.get_digest(db, DIGEST_DATE) is None


def test_the_digest_releases_the_lock_when_it_finishes(db: Connection) -> None:
    add_feeds(db, config())
    run(db, FakeDiscord())
    with psycopg.connect(integration_database_url(), autocommit=True) as other:
        with try_run_lock(other) as acquired:
            assert acquired


# --- dry run and CLI ----------------------------------------------------------------------


def test_preview_shows_the_payloads_and_writes_nothing(db: Connection) -> None:
    cfg = config()
    add_feeds(db, cfg)
    add_article(db, 1)
    add_article(db, 2)

    preview = preview_digest(cfg, db, DIGEST_DATE)

    assert preview.existing_status is None
    assert len(preview.payloads) == 3
    assert scalar(db, "SELECT count(*) FROM digests") == 0
    assert scalar(db, "SELECT count(*) FROM articles WHERE digest_id IS NOT NULL") == 0


def test_preview_reports_an_existing_digest(db: Connection) -> None:
    add_feeds(db, config())
    run(db, FakeDiscord())
    assert preview_digest(config(), db, DIGEST_DATE).existing_status == "empty"


ENV = {
    "DATABASE_URL": "postgresql://unused",
    "DISCORD_DIGEST_BOT_TOKEN": "t",
    "DISCORD_DIGEST_CHANNEL_ID": "prod",
    "DISCORD_DIGEST_TEST_CHANNEL_ID": "test",
}


def test_cli_requires_the_database_and_secrets(config_dir: Path) -> None:
    needed = ("DATABASE_URL", "DISCORD_DIGEST_BOT_TOKEN", "DISCORD_DIGEST_TEST_CHANNEL_ID")
    for missing in needed:
        env = {k: v for k, v in ENV.items() if k != missing}
        assert cli.main(["digest", "--config-dir", str(config_dir)], env=env) == cli.EXIT_CONFIG


def test_cli_dry_run_needs_no_discord_secrets_but_needs_the_database(config_dir: Path) -> None:
    args = ["digest", "--dry-run", "--config-dir", str(config_dir)]
    assert cli.main(args, env={}) == cli.EXIT_CONFIG


def test_cli_rejects_bad_config(tmp_path: Path) -> None:
    assert cli.main(["digest", "--dry-run", "--config-dir", str(tmp_path)], env=ENV) == (
        cli.EXIT_CONFIG
    )


def test_cli_refuses_a_future_date_before_touching_the_database(config_dir: Path) -> None:
    tomorrow = (datetime.now(UTC) + timedelta(days=2)).date().isoformat()
    code = cli.main(["digest", "--date", tomorrow, "--config-dir", str(config_dir)], env=ENV)
    assert code == cli.EXIT_CONFIG


class CliDiscord(FakeDiscord):
    """Stands in for DiscordClient: constructed with a token, used as a context manager."""

    instances: list[CliDiscord] = []
    fail_next: int | None = None  # fail the Nth post of every instance

    def __init__(self, token: str) -> None:
        super().__init__(fail_on_post=CliDiscord.fail_next)
        CliDiscord.instances.append(self)

    def __enter__(self) -> CliDiscord:
        return self

    def __exit__(self, *exc_info: object) -> None:
        return None


def patch_cli(monkeypatch: pytest.MonkeyPatch, conn: Connection) -> None:
    CliDiscord.instances = []
    monkeypatch.setattr(cli, "connect", lambda url: nullcontext(conn))
    monkeypatch.setattr(cli, "DiscordClient", CliDiscord)
    real = cli.run_digest
    monkeypatch.setattr(
        cli, "run_digest", lambda *a, **kw: real(*a, **kw, transport=down())
    )


def test_cli_target_picks_the_channel_and_date_selects_the_digest(
    db: Connection, config_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    add_feeds(db, config())
    add_article(db, 1)
    patch_cli(monkeypatch, db)
    folder = ["--config-dir", str(config_dir)]

    assert cli.main(["digest", "--date", "2026-11-18", "--target", "production", *folder],
                    env=ENV) == cli.EXIT_OK
    assert [channel for channel, _ in CliDiscord.instances[0].sent] == ["prod", "prod"]
    assert dg.get_digest(db, DIGEST_DATE) is not None

    add_article(db, 2)
    assert cli.main(["digest", "--date", "2026-11-17", *folder], env=ENV) == cli.EXIT_OK
    assert [c for c, _ in CliDiscord.instances[1].sent] == ["test", "test"]  # the default
    assert dg.get_digest(db, date(2026, 11, 17)) is None  # a preview records nothing
    assert scalar(db, "SELECT delivery_status FROM articles WHERE id = 2") == "pending"


def table_rows(db: Connection, table: str) -> list[Any]:
    return db.execute(f"SELECT * FROM {table} ORDER BY id").fetchall()


def test_cli_target_test_posts_a_preview_and_leaves_the_database_unchanged(
    db: Connection, config_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    add_feeds(db, config())
    add_article(db, 1)
    add_article(db, 2)
    patch_cli(monkeypatch, db)
    before = table_rows(db, "articles")

    code = cli.main(["digest", "--date", "2026-11-18", "--config-dir", str(config_dir)], env=ENV)

    assert code == cli.EXIT_OK
    assert [c for c, _ in CliDiscord.instances[0].sent] == ["test"] * 3
    assert scalar(db, "SELECT count(*) FROM digests") == 0
    assert table_rows(db, "articles") == before


def test_a_production_run_after_a_test_preview_still_posts_that_date(
    db: Connection, config_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    add_feeds(db, config())
    add_article(db, 1)
    add_article(db, 2)
    patch_cli(monkeypatch, db)
    base = ["digest", "--date", "2026-11-18", "--config-dir", str(config_dir)]

    assert cli.main(base, env=ENV) == cli.EXIT_OK
    assert cli.main([*base, "--target", "production"], env=ENV) == cli.EXIT_OK

    assert [c for c, _ in CliDiscord.instances[1].sent] == ["prod"] * 3
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "posted"
    assert scalar(db, "SELECT count(*) FROM articles WHERE delivery_status = 'posted'") == 2


@pytest.mark.parametrize("status", ["posting", "failed"])
def test_cli_target_test_does_not_resume_an_interrupted_production_digest(
    db: Connection,
    config_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
    status: str,
) -> None:
    start_posting(db, 3)
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None
    if status == "failed":
        dg.set_status(db, row.id, "failed")
    patch_cli(monkeypatch, db)
    listed: list[str] = []

    def list_messages(self: CliDiscord, *args: object, **kwargs: object) -> list[dict[str, Any]]:
        listed.append("called")
        return []

    monkeypatch.setattr(CliDiscord, "list_messages", list_messages)
    digests_before = table_rows(db, "digests")
    articles_before = table_rows(db, "articles")

    with caplog.at_level("INFO"):
        code = cli.main(["digest", "--date", "2026-11-18", "--config-dir", str(config_dir)], env=ENV)

    assert code == cli.EXIT_OK
    assert CliDiscord.instances[0].sent == []
    assert listed == []
    after = dg.get_digest(db, DIGEST_DATE)
    assert after is not None and after.status == status and after.header_message_id is None
    assert table_rows(db, "digests") == digests_before
    assert table_rows(db, "articles") == articles_before
    assert "already exists" in caplog.text


def test_cli_exits_non_zero_when_discord_fails(
    db: Connection, config_dir: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    add_feeds(db, config())
    add_article(db, 1)
    patch_cli(monkeypatch, db)
    monkeypatch.setattr(CliDiscord, "fail_next", 2)  # the header goes out, the article fails

    args = ["digest", "--date", "2026-11-18", "--target", "production"]
    code = cli.main([*args, "--config-dir", str(config_dir)], env=ENV)

    assert code == cli.EXIT_FAILED
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "failed"


def test_cli_dry_run_prints_the_snapshot_without_writing(
    db: Connection,
    config_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    add_feeds(db, config())
    add_article(db, 1)
    patch_cli(monkeypatch, db)

    code = cli.main(["digest", "--dry-run", "--config-dir", str(config_dir)], env=ENV)

    assert code == cli.EXIT_OK
    assert "Article 1" in capsys.readouterr().out
    assert CliDiscord.instances == []
    assert scalar(db, "SELECT count(*) FROM digests") == 0
