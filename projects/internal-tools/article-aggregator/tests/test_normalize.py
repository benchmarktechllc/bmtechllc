from __future__ import annotations

import pytest

from article_aggregator.ingestion.normalize import (
    dedup_keys,
    normalize_title,
    normalize_url,
    sha256_hex,
)


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        # Tracking params go; the rest are kept and sorted.
        ("https://example.com/a?utm_source=rss&utm_medium=feed", "example.com/a"),
        ("https://example.com/a?b=2&utm_campaign=x&a=1", "example.com/a?a=1&b=2"),
        ("https://example.com/a?fbclid=1&gclid=2&mc_cid=3&mc_eid=4&ref=hn&id=7", "example.com/a?id=7"),
        ("https://example.com/a?UTM_Source=x", "example.com/a"),
        ("https://example.com/a?referrer=x", "example.com/a?referrer=x"),
        ("https://example.com/a?q=", "example.com/a?q="),
        # www., host case, default ports, scheme and fragment.
        ("https://www.Example.COM/Path", "example.com/Path"),
        ("http://example.com/a", "example.com/a"),
        ("https://example.com:443/a", "example.com/a"),
        ("http://example.com:80/a", "example.com/a"),
        ("https://example.com:8443/a", "example.com:8443/a"),
        ("https://example.com/a#section-2", "example.com/a"),
        # Trailing slash.
        ("https://example.com/a/", "example.com/a"),
        ("https://example.com/", "example.com"),
        ("https://example.com/a/?utm_source=x", "example.com/a"),
        ("  https://example.com/a  ", "example.com/a"),
    ],
)
def test_normalize_url(url: str, expected: str) -> None:
    assert normalize_url(url) == expected


def test_normalize_url_variants_collide() -> None:
    variants = [
        "https://www.example.com/story/?utm_source=rss&id=1",
        "http://example.com/story?id=1#comments",
        "https://EXAMPLE.com:443/story?fbclid=abc&id=1",
    ]
    assert len({normalize_url(url) for url in variants}) == 1


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("OpenAI ships a new agent SDK - The Verge", "openai ships a new agent sdk"),
        ("OpenAI ships a new agent SDK | Ars Technica", "openai ships a new agent sdk"),
        ("Agents in production - Hacker News Daily Digest", "agents in production"),
        # A five-word tail is not a publisher suffix.
        ("Big news - five words in this tail", "big news five words in this tail"),
        # Only the last separator is a suffix; a hyphen without spaces is not a separator.
        ("Part one - part two - Wired", "part one part two"),
        ("AI-powered search arrives", "ai powered search arrives"),
        # NFKC, case, punctuation, whitespace.
        ("Ｆｕｌｌ‐width   “Quotes”, and: punctuation!", "full width quotes and punctuation"),
        ("Café déjà vu", "café déjà vu"),
        ("C++ tooling", "c++ tooling"),
        ("- Leading dash only", "leading dash only"),
    ],
)
def test_normalize_title(title: str, expected: str) -> None:
    assert normalize_title(title) == expected


def test_title_key_needs_five_words_after_normalization() -> None:
    def key_types(title: str) -> set[str]:
        keys = dedup_keys(feed_url="https://f", guid=None, url="https://e.com/a", title=title)
        return {key.key_type for key in keys}

    assert "title" not in key_types("Weekly roundup")
    assert "title" not in key_types("Four words right here")
    assert "title" in key_types("Five words are right here")
    # The publisher suffix is stripped before counting.
    assert "title" not in key_types("Four words right here - The Verge")


def test_guid_key_is_scoped_by_feed() -> None:
    a = dedup_keys(feed_url="https://a.example/feed", guid="1", url="https://x.com/1", title="t")
    b = dedup_keys(feed_url="https://b.example/feed", guid="1", url="https://x.com/1", title="t")
    assert a[0].key_type == b[0].key_type == "guid"
    assert a[0].key_hash != b[0].key_hash
    assert a[0].key_hash == sha256_hex("https://a.example/feed\n1")
    # The url key is not scoped, so the same story from two feeds collides on it.
    assert a[1] == b[1]


def test_no_guid_key_without_guid() -> None:
    keys = dedup_keys(feed_url="https://f", guid=None, url="https://e.com/a", title="t")
    assert [key.key_type for key in keys] == ["url"]
    assert keys[0].key_hash == sha256_hex("e.com/a")
