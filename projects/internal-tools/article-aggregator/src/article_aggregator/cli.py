"""Command line entry point: `article-aggregator digest|poll|migrate`."""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path

import psycopg

from article_aggregator.config import ConfigError, load_config
from article_aggregator.db.connection import DATABASE_URL_VAR, connect
from article_aggregator.db.migrate import MigrationError, apply_migrations
from article_aggregator.digest import AllFeedsFailedError, PartialPostError, run_digest
from article_aggregator.discord.client import DiscordClient, DiscordError
from article_aggregator.poll import run_poll

TOKEN_VAR = "DISCORD_DIGEST_BOT_TOKEN"
CHANNEL_VARS = {
    "production": "DISCORD_DIGEST_CHANNEL_ID",
    "test": "DISCORD_DIGEST_TEST_CHANNEL_ID",
}

EXIT_OK = 0
EXIT_FAILED = 1
EXIT_CONFIG = 2

log = logging.getLogger("article_aggregator")


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="article-aggregator")
    commands = parser.add_subparsers(dest="command", required=True)

    digest = commands.add_parser("digest", help="fetch feeds and post today's digest")
    digest.add_argument("--dry-run", action="store_true", help="print the payloads, do not post")
    digest.add_argument(
        "--target",
        choices=sorted(CHANNEL_VARS),
        default="test",
        help="which channel to post to (default: test)",
    )
    _add_config_dir(digest)

    poll = commands.add_parser("poll", help="fetch feeds and store new matches in the database")
    poll.add_argument(
        "--seed",
        action="store_true",
        help="store new matches as skipped (rebuild dedup history without posting them)",
    )
    _add_config_dir(poll)

    migrate = commands.add_parser("migrate", help="apply pending database migrations")
    migrate.add_argument(
        "--migrations-dir",
        type=Path,
        default=Path("migrations"),
        help="directory with the numbered .sql files",
    )
    return parser


def _add_config_dir(parser: argparse.ArgumentParser) -> None:
    parser.add_argument(
        "--config-dir", type=Path, default=Path("config"), help="directory with the YAML config"
    )


def _require(env: Mapping[str, str], name: str) -> str:
    value = env.get(name, "").strip()
    if not value:
        raise ConfigError(f"environment variable {name} is not set")
    return value


def main(argv: Sequence[str] | None = None, env: Mapping[str, str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    args = _parser().parse_args(argv)
    env = os.environ if env is None else env
    if args.command == "poll":
        return _poll(args, env)
    if args.command == "migrate":
        return _migrate(args, env)
    return _digest(args, env)


def _digest(args: argparse.Namespace, env: Mapping[str, str]) -> int:
    try:
        config = load_config(args.config_dir)
        if not args.dry_run:
            token = _require(env, TOKEN_VAR)
            channel_id = _require(env, CHANNEL_VARS[args.target])
    except ConfigError as exc:
        log.error("%s", exc)
        return EXIT_CONFIG

    now = datetime.now(UTC)
    try:
        if args.dry_run:
            result = run_digest(config, now=now, poster=None)
        else:
            with DiscordClient(token) as client:
                result = run_digest(
                    config, now=now, poster=lambda payload: client.post_message(channel_id, payload)
                )
    except (AllFeedsFailedError, DiscordError, PartialPostError) as exc:
        log.error("%s", exc)
        return EXIT_FAILED

    if args.dry_run:
        if not result.payloads:
            print("No matches in the last 24 h; nothing would be posted.")
        else:
            json.dump(result.payloads, sys.stdout, indent=2, ensure_ascii=False)
            print()
    elif result.message_ids:
        log.info("posted %d messages to the %s channel", len(result.message_ids), args.target)
    else:
        log.info("quiet day: no matches, nothing posted")
    return EXIT_OK


def _poll(args: argparse.Namespace, env: Mapping[str, str]) -> int:
    try:
        config = load_config(args.config_dir)
        database_url = _require(env, DATABASE_URL_VAR)
    except ConfigError as exc:
        log.error("%s", exc)
        return EXIT_CONFIG

    try:
        with connect(database_url) as conn:
            run_poll(config, conn, now=datetime.now(UTC), seed=args.seed)
    except (AllFeedsFailedError, psycopg.Error) as exc:
        log.error("%s", exc)
        return EXIT_FAILED
    return EXIT_OK


def _migrate(args: argparse.Namespace, env: Mapping[str, str]) -> int:
    try:
        database_url = _require(env, DATABASE_URL_VAR)
    except ConfigError as exc:
        log.error("%s", exc)
        return EXIT_CONFIG

    try:
        with connect(database_url) as conn:
            applied = apply_migrations(conn, args.migrations_dir)
    except (MigrationError, psycopg.Error) as exc:
        log.error("%s", exc)
        return EXIT_FAILED
    if applied:
        log.info("applied migrations: %s", ", ".join(applied))
    else:
        log.info("database is up to date")
    return EXIT_OK
