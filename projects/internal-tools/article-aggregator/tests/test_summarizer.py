"""Slice 2c: the plain-code summarizer and how summaries are stored and posted."""

from __future__ import annotations

import pytest

from article_aggregator.db import digests as dg
from article_aggregator.db.connection import Connection
from article_aggregator.db.feeds import sync_feeds
from article_aggregator.db.store import store_match
from article_aggregator.ingestion.models import Entry, Match
from article_aggregator.ingestion.text import summarize_text
from article_aggregator.summarizer import (
    NO_SUMMARY,
    PlainSummarizer,
    Summary,
    summarize_safely,
)

from .conftest import NOW, make_entry
from .digest_helpers import (
    DIGEST_DATE,
    FakeDiscord,
    add_article,
    add_feeds,
    config,
    scalar,
)
from .test_digest import run

LIMIT = 300


def sentence(length: int, word: str = "word") -> str:
    """A sentence of exactly `length` characters (capital start, full stop), no earlier stop."""
    body = " ".join([word] * length)[: length - 1].rstrip()
    return ("Begin " + body)[: length - 1].ljust(length - 1, "x") + "."


# --- summarize_text ------------------------------------------------------------------------


def test_short_text_is_returned_unchanged() -> None:
    text = "A short summary. It has two sentences."
    assert summarize_text(text) == text
    exactly = "x" * LIMIT
    assert summarize_text(exactly) == exactly


def test_a_long_text_is_cut_after_the_last_sentence_that_ends_within_300_chars() -> None:
    first = sentence(120)
    second = sentence(150)  # ends at 120 + 1 + 150 = 271, within the limit
    third = sentence(100)
    text = f"{first} {second} {third}"

    assert summarize_text(text) == f"{first} {second}"


def test_a_sentence_end_before_150_chars_is_not_used() -> None:
    early = sentence(100)
    rest = "continues " * 40  # no further sentence end, well past 300 chars
    result = summarize_text(f"{early} {rest}".strip())

    assert result.endswith("…") and not result.endswith(".")
    assert len(result) <= LIMIT


def test_without_a_usable_sentence_the_cut_is_at_a_word_boundary_with_an_ellipsis() -> None:
    result = summarize_text("alpha beta gamma " * 40)

    assert result.endswith("…") and len(result) <= LIMIT
    assert result[:-1].split(" ")[-1] in {"alpha", "beta", "gamma"}  # no word is cut in half


def test_a_sentence_end_exactly_at_150_and_exactly_at_300_both_count() -> None:
    at_150 = sentence(150) + " " + "Tail " * 60
    assert summarize_text(at_150) == sentence(150)
    at_300 = sentence(300) + " Next sentence here."
    assert summarize_text(at_300) == sentence(300)


def test_abbreviations_and_lowercase_continuations_are_not_sentence_ends() -> None:
    first = sentence(160)[:-1] + " e.g. the" + " word" * 30  # "e.g. the": next word is lowercase
    result = summarize_text(first)
    assert result.endswith("…")  # no sentence boundary was found, so a word cut


def test_closing_quotes_stay_with_their_sentence() -> None:
    text = sentence(160)[:-1] + '."' + " Next one begins here" + " and goes on" * 20
    assert summarize_text(text).endswith('."')


def test_text_with_no_spaces_still_fits_the_limit() -> None:
    result = summarize_text("x" * 1000)
    assert len(result) <= LIMIT and result.endswith("…")


@pytest.mark.parametrize("size", [301, 350, 500, 2000])
def test_the_result_never_exceeds_300_chars(size: int) -> None:
    for text in (("Word. " * size)[:size], ("longerword " * size)[:size], "é" * size):
        assert len(summarize_text(text)) <= LIMIT


# --- PlainSummarizer -----------------------------------------------------------------------


def entry(title: str = "A title", summary_html: str = "") -> Entry:
    return make_entry(title, summary_html=summary_html)


def test_html_is_stripped_and_the_summary_is_recorded_as_rss_summary() -> None:
    summary = PlainSummarizer().summarize(
        entry(summary_html="<p>Attackers <b>exploited</b> a bug &amp; stole data.</p>")
    )
    assert summary == Summary("Attackers exploited a bug & stole data.", "rss_summary")


def test_a_summary_equal_to_the_title_is_dropped() -> None:
    result = PlainSummarizer().summarize(entry("Big  News", "<p>big news</p>"))
    assert result == NO_SUMMARY


@pytest.mark.parametrize("html", ["", "   ", "<p></p>", "<script>x()</script>"])
def test_an_empty_summary_is_none(html: str) -> None:
    assert PlainSummarizer().summarize(entry(summary_html=html)) == NO_SUMMARY


def test_a_long_summary_is_shortened() -> None:
    summary = PlainSummarizer().summarize(entry(summary_html="<p>" + "word " * 200 + "</p>"))
    assert summary.status == "rss_summary"
    assert summary.text is not None and len(summary.text) <= LIMIT


class Exploding:
    def summarize(self, entry: Entry) -> Summary:
        raise RuntimeError("summarizer bug")


def test_a_summarizer_that_raises_falls_back_to_none() -> None:
    assert summarize_safely(Exploding(), entry(summary_html="<p>text</p>")) == NO_SUMMARY


# --- storing and posting -------------------------------------------------------------------

STORE_FEED = "https://a.example/feed"


@pytest.fixture
def stored(db: Connection) -> Connection:
    from article_aggregator.config import FeedConfig

    sync_feeds(db, [FeedConfig(name="A", url=STORE_FEED)], NOW)
    return db


def store(conn: Connection, **entry_kwargs: object) -> int:
    match = Match(entry=make_entry(**entry_kwargs), keywords=("kw",))  # type: ignore[arg-type]
    article_id = store_match(conn, feed_url=STORE_FEED, match=match, now=NOW)
    assert article_id is not None
    return article_id


def stored_summary(conn: Connection, article_id: int) -> tuple[str | None, str]:
    row = conn.execute(
        "SELECT summary, summary_status FROM articles WHERE id = %s", (article_id,)
    ).fetchone()
    assert row is not None
    return row[0], row[1]


def test_a_new_article_is_stored_with_its_summary(stored: Connection) -> None:
    article_id = store(stored, summary_html="<p>Plain <i>text</i>.</p>")
    assert stored_summary(stored, article_id) == ("Plain text.", "rss_summary")
    # The raw feed text is kept as it arrived.
    row = stored.execute("SELECT rss_summary FROM articles WHERE id = %s", (article_id,)).fetchone()
    assert row == ("<p>Plain <i>text</i>.</p>",)


def test_a_summary_equal_to_the_title_is_stored_as_none(stored: Connection) -> None:
    article_id = store(stored, title="Same", summary_html="Same")
    assert stored_summary(stored, article_id) == (None, "none")


def test_a_summarizer_that_raises_never_blocks_storing(stored: Connection) -> None:
    match = Match(entry=make_entry(summary_html="<p>text</p>"), keywords=("kw",))

    article_id = store_match(
        stored, feed_url=STORE_FEED, match=match, now=NOW, summarizer=Exploding()
    )

    assert article_id is not None
    assert stored_summary(stored, article_id) == (None, "none")
    assert scalar(stored, "SELECT delivery_status FROM articles") == "pending"


def posted_embed(discord: FakeDiscord) -> dict[str, object]:
    embed: dict[str, object] = discord.sent[-1][1]["embeds"][0]
    return embed


def test_the_digest_posts_the_stored_summary(db: Connection) -> None:
    add_feeds(db, config())
    article_id = add_article(db, 1, summary="Stored plain summary.", summary_status="rss_summary")
    db.execute("UPDATE articles SET rss_summary = '<p>raw html, ignored</p>' WHERE id = %s",
               (article_id,))
    discord = FakeDiscord()

    run(db, discord)

    assert posted_embed(discord)["description"] == "Stored plain summary."


def test_a_stored_summary_with_markup_characters_is_posted_as_written(db: Connection) -> None:
    add_feeds(db, config())
    add_article(db, 1, summary="Fix for <script> tags & 5 < 6", summary_status="rss_summary")
    discord = FakeDiscord()

    run(db, discord)

    description = str(posted_embed(discord)["description"])
    assert "script" in description and "5 \\< 6" in description  # escaped for Discord, kept


def test_an_article_with_no_summary_posts_title_and_link_only(db: Connection) -> None:
    add_feeds(db, config())
    add_article(db, 1, summary=None, summary_status="none")
    discord = FakeDiscord()

    run(db, discord)

    embed = posted_embed(discord)
    assert "description" not in embed
    assert embed["title"] == "Article 1" and "url" in embed


def test_an_article_stored_before_slice_2c_falls_back_to_the_rss_summary(
    db: Connection,
) -> None:
    add_feeds(db, config())
    add_article(db, 1)  # summary_status stays 'pending', rss_summary is '<p>Summary 1</p>'
    discord = FakeDiscord()

    run(db, discord)

    assert posted_embed(discord)["description"] == "Summary 1"
    assert scalar(db, "SELECT summary_status FROM articles") == "pending"  # not rewritten
    row = dg.get_digest(db, DIGEST_DATE)
    assert row is not None and row.status == "posted"
