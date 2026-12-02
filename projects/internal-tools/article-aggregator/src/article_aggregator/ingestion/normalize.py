"""URL and title normalization, and the sha256 dedup keys built from them (SPEC.md *Dedup keys*)."""

from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass
from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit

KeyType = Literal["guid", "url", "title"]

TITLE_KEY_MIN_WORDS = 5
PUBLISHER_SUFFIX_MAX_WORDS = 4

_TRACKING_PARAMS = frozenset({"fbclid", "gclid", "mc_cid", "mc_eid", "ref"})
_DEFAULT_PORTS = frozenset({80, 443})
# The last " - X" or " | X" in a title; the head must keep at least one character.
_PUBLISHER_SUFFIX = re.compile(r"^(?P<head>.*\S)\s+[-|]\s+(?P<tail>\S.*?)\s*$")


@dataclass(frozen=True)
class DedupKey:
    key_type: KeyType
    key_hash: str


def normalize_url(url: str) -> str:
    """Scheme and fragment dropped, host lowercased without `www.` or a default port, tracking
    params removed, the rest sorted, and no trailing `/`."""
    parts = urlsplit(url.strip())
    host = (parts.hostname or "").removeprefix("www.")
    try:
        port = parts.port
    except ValueError:  # a non-numeric or out-of-range port: keep the host alone
        port = None
    netloc = f"{host}:{port}" if port is not None and port not in _DEFAULT_PORTS else host
    params = sorted(
        (key, value)
        for key, value in parse_qsl(parts.query, keep_blank_values=True)
        if not _is_tracking_param(key)
    )
    path = parts.path.rstrip("/")
    query = urlencode(params)
    return f"{netloc}{path}?{query}" if query else f"{netloc}{path}"


def _is_tracking_param(key: str) -> bool:
    key = key.lower()
    return key.startswith("utm_") or key in _TRACKING_PARAMS


def normalize_title(title: str) -> str:
    """NFKC, lowercase, a short trailing ` - Publisher` / ` | Publisher` removed, punctuation
    removed, whitespace collapsed."""
    text = " ".join(unicodedata.normalize("NFKC", title).lower().split())
    suffix = _PUBLISHER_SUFFIX.match(text)
    if suffix and len(suffix["tail"].split()) <= PUBLISHER_SUFFIX_MAX_WORDS:
        text = suffix["head"]
    # Punctuation becomes a space so "AI-powered" and "AI powered" normalize alike.
    text = "".join(" " if unicodedata.category(ch).startswith("P") else ch for ch in text)
    return " ".join(text.split())


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def dedup_keys(*, feed_url: str, guid: str | None, url: str, title: str) -> list[DedupKey]:
    """The keys for one entry: `guid` (scoped by feed), `url`, and `title` if it has ≥ 5 words."""
    keys: list[DedupKey] = []
    if guid:
        # guids are only unique within a feed.
        keys.append(DedupKey("guid", sha256_hex(f"{feed_url}\n{guid}")))
    keys.append(DedupKey("url", sha256_hex(normalize_url(url))))
    normalized_title = normalize_title(title)
    if len(normalized_title.split()) >= TITLE_KEY_MIN_WORDS:
        keys.append(DedupKey("title", sha256_hex(normalized_title)))
    return keys
