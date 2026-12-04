"""Command line entry point: `article-aggregator digest|poll|migrate`."""

from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from collections.abc import Mapping, Sequence
from datetime import UTC, date, datetime
from pathlib import Path

import psycopg

from article_aggregator.config import ConfigError, load_config
from article_aggregator.db.connection import DATABASE_URL_VAR, RunLockTimeoutError, connect
from article_aggregator.db.migrate import MigrationError, apply_migrations
from article_aggregator.digest import (
    DIGEST_TZ,
    AllFeedsFailedError,
    DigestDateError,
    DigestPreview,
    PartialPostError,
    post_preview,
    preview_digest,
    resolve_digest_date,
    run_digest,
)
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

    digest = commands.add_parser("digest", help="post the digest from the database")
    digest.add_argument("--dry-run", action="store_true", help="print the payloads, do not post")
    digest.add_argument(
        "--date",
        type=date.fromisoformat,
        metavar="YYYY-MM-DD",
        help="digest date in Nairobi (default: today); to rerun a missed digest",
    )
    digest.add_argument(
        "--scheduled",
        action="store_true",
        help="a scheduled run: one that starts before 08:30 EAT digests yesterday",
    )
    digest.add_argument(
        "--target",
        choices=sorted(CHANNEL_VARS),
        default="test",
        help="production runs the digest; test posts a preview and records nothing (default: test)",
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
        database_url = _require(env, DATABASE_URL_VAR)
        if not args.dry_run:
            token = _require(env, TOKEN_VAR)
            channel_id = _require(env, CHANNEL_VARS[args.target])
    except ConfigError as exc:
        log.error("%s", exc)
        return EXIT_CONFIG

    now = datetime.now(UTC)
    try:
        if args.dry_run:
            # A dry run never writes, so the date rules (which guard the real slot) do not apply.
            digest_date = args.date or now.astimezone(DIGEST_TZ).date()
        else:
            digest_date = resolve_digest_date(now, args.date, scheduled=args.scheduled)
    except DigestDateError as exc:
        log.error("%s", exc)
        return EXIT_CONFIG

    try:
        with connect(database_url) as conn:
            if args.dry_run:
                return _print_preview(preview_digest(config, conn, digest_date))
            with DiscordClient(token) as client:
                if args.target == "test":
                    return _report_preview(
                        post_preview(
                            config, conn, digest_date, discord=client, channel_id=channel_id
                        )
                    )
                run_digest(
                    config,
                    conn,
                    now=now,
                    digest_date=digest_date,
                    discord=client,
                    channel_id=channel_id,
                )
    except (
        AllFeedsFailedError,
        DiscordError,
        PartialPostError,
        RunLockTimeoutError,
        psycopg.Error,
    ) as exc:
        log.error("%s", exc)
        return EXIT_FAILED
    return EXIT_OK


def _report_preview(preview: DigestPreview) -> int:
    if preview.existing_status is not None:
        log.info(
            "digest %s already exists (%s); nothing posted to the test channel",
            preview.digest_date,
            preview.existing_status,
        )
    elif not preview.payloads:
        log.info("no pending matches; nothing posted")
    else:
        log.info(
            "preview: posted %d messages to the test channel; nothing was recorded",
            len(preview.payloads),
        )
    return EXIT_OK


def _print_preview(preview: DigestPreview) -> int:
    if preview.existing_status is not None:
        print(f"The digest for {preview.digest_date} already exists ({preview.existing_status}).")
    elif not preview.payloads:
        print("No pending matches; nothing would be posted.")
    else:
        json.dump(preview.payloads, sys.stdout, indent=2, ensure_ascii=False)
        print()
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
