"""Plain-code summarizer: the RSS summary, cleaned and shortened. No model involved."""

from __future__ import annotations

from article_aggregator.ingestion.models import Entry
from article_aggregator.ingestion.text import normalize_text, strip_html, summarize_text
from article_aggregator.summarizer.base import NO_SUMMARY, Summary

SUMMARY_LIMIT = 300
MIN_SENTENCE_CHARS = 150


class PlainSummarizer:
    def summarize(self, entry: Entry) -> Summary:
        text = strip_html(entry.summary_html)
        if not text or text.casefold() == normalize_text(entry.title).casefold():
            return NO_SUMMARY
        return Summary(summarize_text(text, SUMMARY_LIMIT, MIN_SENTENCE_CHARS), "rss_summary")
