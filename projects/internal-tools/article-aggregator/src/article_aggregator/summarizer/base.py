"""The summarizer interface. Slice 2c has one plain-code implementation; an LLM one comes later.

A summarizer must never stop an article from being stored or posted: callers use
`summarize_safely`, which turns any exception into "no summary".
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Literal, Protocol

from article_aggregator.ingestion.models import Entry

log = logging.getLogger(__name__)

# `article_text` and `llm` are reserved for later slices (the schema already allows them).
SummaryStatus = Literal["rss_summary", "none"]


@dataclass(frozen=True)
class Summary:
    text: str | None
    status: SummaryStatus


NO_SUMMARY = Summary(None, "none")


class Summarizer(Protocol):
    def summarize(self, entry: Entry) -> Summary: ...


def summarize_safely(summarizer: Summarizer, entry: Entry) -> Summary:
    """The summarizer's result, or `NO_SUMMARY` (title and link only) if it raises."""
    try:
        return summarizer.summarize(entry)
    except Exception:
        log.warning("summarizer failed for %s; storing it without a summary", entry.url,
                    exc_info=True)
        return NO_SUMMARY
