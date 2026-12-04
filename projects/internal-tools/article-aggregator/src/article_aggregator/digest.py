"""Digest (slice 2b): post each matched article at most once, from the database.

Follows docs/SPEC.md *Digest procedure*: resolve the date, take the run lock, reconcile an
interrupted run from the channel history, snapshot the pending articles, post a header and the
top 10 as separate messages (committing each message ID as it is confirmed), retire the rest of
the snapshot as `skipped`, and prune old dedup state.
"""

from __future__ import annotations

import html
import logging
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Any, Protocol
from zoneinfo import ZoneInfo

import httpx
import psycopg

from article_aggregator.config import AppConfig
from article_aggregator.db import digests as db
from article_aggregator.db.connection import RUN_LOCK_WAIT_SECONDS, Connection, run_lock
from article_aggregator.db.digests import DigestArticle, DigestRow
from article_aggregator.discord.client import DiscordError
from article_aggregator.discord.embeds import (
    MAX_ARTICLES,
    Payload,
    article_message,
    header_message,
    select_capped,
)
from article_aggregator.ingestion.collect import AllFeedsFailedError as AllFeedsFailedError
from article_aggregator.ingestion.models import Entry, Match
from article_aggregator.ingestion.normalize import normalize_url
from article_aggregator.poll import run_poll

log = logging.getLogger(__name__)

DIGEST_TZ = ZoneInfo("Africa/Nairobi")
# A digest for today cannot start before this local time (SPEC.md *Digest procedure*, step 1).
EARLIEST_RUN = time(8, 30)
# Messages read back from the channel when reconciling an interrupted run.
HISTORY_LIMIT = 100


class DigestDateError(Exception):
    """The requested digest date is not allowed; nothing was written."""


class PartialPostError(Exception):
    """Posting stopped partway; the messages already sent keep their IDs, and a rerun resumes."""

    def __init__(self, posted: int, total: int, cause: Exception) -> None:
        super().__init__(f"posted {posted} of {total} digest messages, then failed: {cause}")
        self.posted = posted
        self.total = total


class DigestDiscord(Protocol):
    def post_message(self, channel_id: str, payload: dict[str, Any]) -> str: ...

    def list_messages(self, channel_id: str, limit: int = 100) -> list[dict[str, Any]]: ...

    def bot_user_id(self) -> str: ...


@dataclass(frozen=True)
class DigestResult:
    digest_date: date
    status: str  # "posted" or "empty"
    already_done: bool  # a row for the date was already posted or empty; nothing was done
    resumed: bool  # an interrupted run (`posting` or `failed`) was continued
    shown: int  # articles in this digest
    retired: int  # snapshot articles marked `skipped`
    messages_sent: int  # messages posted by this run


@dataclass(frozen=True)
class DigestPreview:
    digest_date: date
    existing_status: str | None
    payloads: list[Payload]


def resolve_digest_date(now: datetime, requested: date | None, *, scheduled: bool = False) -> date:
    """The date this run digests (Africa/Nairobi), or `DigestDateError`.

    A future date is refused, and so is today before 08:30 EAT (it would take the morning's slot
    from the scheduled run). A scheduled run without a date that starts before 08:30 EAT is a
    late run for the previous day's slot, so it uses yesterday.
    """
    local = now.astimezone(DIGEST_TZ)
    today = local.date()
    too_early = local.time() < EARLIEST_RUN
    if requested is None:
        digest_date = today - timedelta(days=1) if scheduled and too_early else today
    else:
        digest_date = requested
    if digest_date > today:
        raise DigestDateError(f"{digest_date} is in the future (it is {today} in Nairobi)")
    if digest_date == today and too_early:
        raise DigestDateError(
            f"it is {local:%H:%M} EAT, before {EARLIEST_RUN:%H:%M}: a digest for {today} cannot"
            f" run yet. To rerun yesterday's digest, use --date {today - timedelta(days=1)}"
        )
    return digest_date


def rank_snapshot(articles: list[DigestArticle]) -> list[DigestArticle]:
    """Most distinct keywords first, then newest (published, else first seen), then URL."""
    return sorted(
        articles,
        key=lambda a: (
            -len(set(a.keywords)),
            -(a.published_at or a.first_seen_at).timestamp(),
            normalize_url(a.url),
        ),
    )


def _summary_html(article: DigestArticle) -> str:
    """What the embed builder shows as the summary.

    A stored summary is plain text (empty for `none`: title and link only); it is escaped so it
    survives the builder's HTML stripping unchanged. An article stored before slice 2c is still
    `pending`: it falls back to its raw RSS summary, cleaned and truncated at post time.
    """
    if article.summary_status == "pending":
        return article.rss_summary
    return html.escape(article.summary or "")


def _match(article: DigestArticle) -> Match:
    entry = Entry(
        title=article.title,
        url=article.url,
        guid=None,
        summary_html=_summary_html(article),
        published_at=article.published_at,
        feed_name=article.feed_name,
    )
    return Match(entry=entry, keywords=article.keywords)


def _shown(ranked: list[DigestArticle], config: AppConfig) -> list[DigestArticle]:
    """The articles that get a message: the top 10 after per-feed caps, in rank order."""
    return select_capped(ranked, lambda a: a.feed_name, config.feed_caps, MAX_ARTICLES)


def preview_digest(config: AppConfig, conn: Connection, digest_date: date) -> DigestPreview:
    """What a digest run would post now, without taking the lock or writing anything."""
    row = db.get_digest(conn, digest_date)
    if row is not None:
        return DigestPreview(digest_date, row.status, [])
    shown = _shown(rank_snapshot(db.pending_articles(conn)), config)
    if not shown:
        return DigestPreview(digest_date, None, [])
    payloads = [header_message(digest_date, len(shown))]
    payloads.extend(article_message(_match(a)) for a in shown)
    return DigestPreview(digest_date, None, payloads)


def post_preview(
    config: AppConfig,
    conn: Connection,
    digest_date: date,
    *,
    discord: DigestDiscord,
    channel_id: str,
) -> DigestPreview:
    """Post what a digest would show to `channel_id`. Takes no lock and writes nothing."""
    preview = preview_digest(config, conn, digest_date)
    for payload in preview.payloads:
        discord.post_message(channel_id, payload)
    return preview


def run_digest(
    config: AppConfig,
    conn: Connection,
    *,
    now: datetime,
    digest_date: date,
    discord: DigestDiscord,
    channel_id: str,
    transport: httpx.AsyncBaseTransport | None = None,
    lock_timeout: float = RUN_LOCK_WAIT_SECONDS,
) -> DigestResult:
    """Run the digest for `digest_date` (already checked by `resolve_digest_date`)."""
    with run_lock(conn, timeout_seconds=lock_timeout):
        row = db.get_digest(conn, digest_date)
        if row is not None and row.status in ("posted", "empty"):
            log.info("digest %s is already %s; nothing to do", digest_date, row.status)
            return DigestResult(digest_date, row.status, True, False, 0, 0, 0)

        resumed = row is not None
        if row is None:
            row = _start_digest(config, conn, now, digest_date, transport)
            if row.status == "empty":
                log.info("digest %s: no new matches; nothing posted", digest_date)
                _prune_quietly(conn, now)
                return DigestResult(digest_date, "empty", False, False, 0, 0, 0)
        else:
            log.info("digest %s was %s; resuming", digest_date, row.status)
            db.set_status(conn, row.id, "posting")
            row = _reconcile(config, conn, discord, channel_id, row, now)

        shown, sent = _post(config, conn, discord, channel_id, row, now)
        retired = len(row.ranked_article_ids) - len(shown)
        db.finalize(conn, row.id, row.ranked_article_ids, len(shown), now)
        _prune_quietly(conn, now)

    log.info(
        "digest %s: posted %d messages (%d articles), retired %d%s",
        digest_date,
        sent,
        len(shown),
        retired,
        ", resumed" if resumed else "",
    )
    return DigestResult(digest_date, "posted", False, resumed, len(shown), retired, sent)


def _start_digest(
    config: AppConfig,
    conn: Connection,
    now: datetime,
    digest_date: date,
    transport: httpx.AsyncBaseTransport | None,
) -> DigestRow:
    """No row yet: one final poll, then snapshot the pending articles into a new row."""
    try:
        run_poll(config, conn, now=now, transport=transport)
    except AllFeedsFailedError as exc:
        log.warning("final poll failed (%s); digesting what is already stored", exc)
    snapshot = rank_snapshot(db.pending_articles(conn))
    if not snapshot:
        return db.create_empty(conn, digest_date, now)
    return db.create_snapshot(conn, digest_date, [a.id for a in snapshot], now)


def _reconcile(
    config: AppConfig,
    conn: Connection,
    discord: DigestDiscord,
    channel_id: str,
    row: DigestRow,
    now: datetime,
) -> DigestRow:
    """Record the IDs of messages that reached Discord but were never committed, so the
    resumed run posts only what is still missing."""
    ranked = db.articles_by_id(conn, row.ranked_article_ids)
    shown = _shown(ranked, config)
    missing_article = [a for a in shown if a.discord_message_id is None]
    if row.header_message_id is not None and not missing_article:
        return row

    bot_id = discord.bot_user_id()
    day_start = datetime.combine(row.digest_date, time.min, tzinfo=DIGEST_TZ)
    messages = [
        m
        for m in discord.list_messages(channel_id, HISTORY_LIMIT)
        if m.get("author", {}).get("id") == bot_id and _sent_at(m) >= day_start
    ]

    needle = f"Digest {row.digest_date.isoformat()}"
    header_id = row.header_message_id
    if header_id is None:
        for message in messages:
            if needle in str(message.get("content", "")):
                header_id = str(message["id"])
                db.set_header_message(conn, row.id, header_id)
                log.info("recovered the header message %s from the channel", header_id)
                break
    for article in missing_article:
        for message in messages:
            if any(embed.get("url") == article.url for embed in message.get("embeds", [])):
                db.record_posted(conn, article.id, str(message["id"]), now)
                log.info("recovered the message for article %d from the channel", article.id)
                break
    return DigestRow(
        row.id, row.digest_date, row.status, row.ranked_article_ids, header_id
    )


def _sent_at(message: dict[str, Any]) -> datetime:
    sent = datetime.fromisoformat(str(message["timestamp"]))
    return sent if sent.tzinfo else sent.replace(tzinfo=UTC)


def _post(
    config: AppConfig,
    conn: Connection,
    discord: DigestDiscord,
    channel_id: str,
    row: DigestRow,
    now: datetime,
) -> tuple[list[DigestArticle], int]:
    """Post the header (unless recorded) and every shown article without a message ID.

    Each ID is committed as soon as Discord confirms it. On a Discord error the row becomes
    `failed` and `PartialPostError` is raised; a rerun resumes from the committed IDs.
    """
    shown = _shown(db.articles_by_id(conn, row.ranked_article_ids), config)
    total = 1 + len(shown)
    done = (1 if row.header_message_id else 0) + sum(1 for a in shown if a.discord_message_id)
    sent = 0
    try:
        if row.header_message_id is None:
            message_id = discord.post_message(channel_id, header_message(row.digest_date, len(shown)))
            db.set_header_message(conn, row.id, message_id)
            done += 1
            sent += 1
        for article in shown:
            if article.discord_message_id is not None:
                continue
            message_id = discord.post_message(channel_id, article_message(_match(article)))
            db.record_posted(conn, article.id, message_id, now)
            done += 1
            sent += 1
    except DiscordError as exc:
        db.set_status(conn, row.id, "failed")
        raise PartialPostError(done, total, exc) from exc
    return shown, sent


def _prune_quietly(conn: Connection, now: datetime) -> None:
    """Prune old dedup state; an error here never changes the digest's status."""
    try:
        result = db.prune(conn, now)
    except psycopg.Error as exc:
        log.warning("prune failed (the digest is unaffected): %s", exc)
        return
    log.info(
        "prune: deleted %d keys, %d articles, %d feeds", result.keys, result.articles, result.feeds
    )
