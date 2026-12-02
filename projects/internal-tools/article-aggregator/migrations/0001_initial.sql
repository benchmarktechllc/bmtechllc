-- Slice 2a: runtime state for poll, dedup and (from slice 2b) the digest. See docs/SPEC.md *Data model*.
-- Applied migrations are never edited: add a new numbered file instead.

CREATE TABLE feeds (
    url                  text PRIMARY KEY,
    name                 text NOT NULL,
    enabled              boolean NOT NULL DEFAULT true,
    removed_at           timestamptz,
    etag                 text,
    last_modified        text,
    last_fetched_at      timestamptz,
    last_status          text,
    consecutive_failures integer NOT NULL DEFAULT 0
);

CREATE TABLE digests (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    digest_date        date NOT NULL UNIQUE,
    status             text NOT NULL CHECK (status IN ('posting', 'posted', 'failed', 'empty')),
    ranked_article_ids bigint[] NOT NULL DEFAULT '{}',
    started_at         timestamptz NOT NULL,
    finished_at        timestamptz,
    article_count      integer,
    header_message_id  text
);

CREATE TABLE articles (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    feed_url           text NOT NULL REFERENCES feeds (url),
    url                text NOT NULL,
    title              text NOT NULL,
    rss_summary        text NOT NULL DEFAULT '',
    published_at       timestamptz,
    first_seen_at      timestamptz NOT NULL,
    matched_keywords   text[] NOT NULL,
    summary            text,
    summary_status     text NOT NULL DEFAULT 'pending'
                       CHECK (summary_status IN ('pending', 'rss_summary', 'article_text', 'llm', 'none')),
    delivery_status    text NOT NULL DEFAULT 'pending'
                       CHECK (delivery_status IN ('pending', 'posted', 'skipped')),
    digest_id          bigint REFERENCES digests (id),
    discord_message_id text,
    posted_at          timestamptz
);

-- The digest snapshot reads pending articles not yet in a digest.
CREATE INDEX articles_undigested_idx ON articles (id) WHERE delivery_status = 'pending' AND digest_id IS NULL;
-- Prune deletes removed feeds that have no articles.
CREATE INDEX articles_feed_url_idx ON articles (feed_url);

CREATE TABLE article_keys (
    key_hash      text PRIMARY KEY CHECK (key_hash ~ '^[0-9a-f]{64}$'),
    key_type      text NOT NULL CHECK (key_type IN ('guid', 'url', 'title')),
    article_id    bigint NOT NULL REFERENCES articles (id),
    first_seen_at timestamptz NOT NULL,
    last_seen_at  timestamptz NOT NULL
);

-- Prune deletes articles that no key references.
CREATE INDEX article_keys_article_id_idx ON article_keys (article_id);
