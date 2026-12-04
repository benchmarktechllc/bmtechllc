"""Text cleanup shared by matching and embed formatting."""

from __future__ import annotations

import unicodedata
from html.parser import HTMLParser

_SKIPPED_TAGS = frozenset({"script", "style", "noscript", "template"})
# Block-level tags separate words ("<p>a</p><p>b</p>" is "a b"); inline tags do not.
_BLOCK_TAGS = frozenset({
    "address", "article", "aside", "blockquote", "br", "dd", "div", "dl", "dt", "figcaption",
    "figure", "footer", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hr", "li", "ol", "p",
    "pre", "section", "table", "td", "th", "tr", "ul",
})


class _TextExtractor(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in _SKIPPED_TAGS:
            self._skip_depth += 1
        if tag in _BLOCK_TAGS:
            self.parts.append(" ")

    def handle_endtag(self, tag: str) -> None:
        if tag in _SKIPPED_TAGS and self._skip_depth:
            self._skip_depth -= 1
        if tag in _BLOCK_TAGS:
            self.parts.append(" ")

    def handle_data(self, data: str) -> None:
        if not self._skip_depth:
            self.parts.append(data)


def normalize_text(text: str) -> str:
    """NFKC-normalize and collapse all whitespace runs to single spaces."""
    return " ".join(unicodedata.normalize("NFKC", text).split())


def strip_html(html: str) -> str:
    """Return the visible text of an HTML fragment, entities decoded, whitespace collapsed."""
    parser = _TextExtractor()
    parser.feed(html)
    parser.close()
    return normalize_text("".join(parser.parts))


def truncate(text: str, limit: int) -> str:
    """Cut text to at most `limit` characters at a word boundary, ending with an ellipsis."""
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    space = cut.rfind(" ")
    if space > 0:
        cut = cut[:space]
    return cut.rstrip(" ,;:-") + "…"


_SENTENCE_END = ".!?"
_CLOSERS = "\"')]\u201d\u2019"
_OPENERS = "\"'([\u201c\u2018"


def summarize_text(text: str, limit: int = 300, min_sentence: int = 150) -> str:
    """Shorten `text` (already plain, whitespace-collapsed) to at most `limit` characters.

    Text that fits is returned unchanged. Otherwise cut after the last sentence end that falls
    between `min_sentence` and `limit` characters, or, with none, at a word boundary plus `…`.
    A sentence end is `.`, `!` or `?` (and any closing quote) followed by a space and a capital
    letter or digit, so "e.g. the" and "vs. the" do not count.
    """
    if len(text) <= limit:
        return text
    cut = _last_sentence_end(text, limit, min_sentence)
    return text[:cut] if cut else truncate(text, limit)


def _last_sentence_end(text: str, limit: int, minimum: int) -> int | None:
    best: int | None = None
    for i, char in enumerate(text[:limit]):
        if char not in _SENTENCE_END:
            continue
        end = i + 1
        while end < len(text) and text[end] in _CLOSERS:
            end += 1
        if end > limit:
            break
        if end < minimum or text[end : end + 1] != " ":
            continue
        following = text[end + 1 :].lstrip(_OPENERS)[:1]
        if following and (following.isupper() or following.isdigit()):
            best = end
    return best
