"""Database connections and the run lock shared by `poll` and `digest`."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
import psycopg.errors
from psycopg.rows import TupleRow

Connection = psycopg.Connection[TupleRow]

DATABASE_URL_VAR = "DATABASE_URL"
CONNECT_TIMEOUT_SECONDS = 10
# Session-level advisory lock key (the bytes "artagg" + 0x0001). Poll and digest take the same one.
RUN_LOCK_KEY = int.from_bytes(b"artagg\x00\x01", "big")
# How long the digest waits for a running poll before giving up (SPEC.md *Digest procedure*).
RUN_LOCK_WAIT_SECONDS = 600.0


class RunLockTimeoutError(Exception):
    """The run lock was still held after the wait."""


def connect(database_url: str) -> Connection:
    """Autocommit connection: every write goes inside an explicit `conn.transaction()`."""
    return psycopg.connect(
        database_url,
        autocommit=True,
        connect_timeout=CONNECT_TIMEOUT_SECONDS,
        application_name="article-aggregator",
    )


@contextmanager
def try_run_lock(conn: Connection) -> Iterator[bool]:
    """Yield whether the run lock was taken, without waiting; release it on exit.

    Session advisory locks need a direct connection: through a transaction-mode pooler the
    lock can land on a different server session than the unlock.
    """
    row = conn.execute("SELECT pg_try_advisory_lock(%s)", (RUN_LOCK_KEY,)).fetchone()
    acquired = bool(row and row[0])
    try:
        yield acquired
    finally:
        if acquired and not conn.closed:
            conn.execute("SELECT pg_advisory_unlock(%s)", (RUN_LOCK_KEY,))


@contextmanager
def run_lock(conn: Connection, *, timeout_seconds: float = RUN_LOCK_WAIT_SECONDS) -> Iterator[None]:
    """Take the run lock, waiting up to `timeout_seconds`, and release it on exit.

    Raises `RunLockTimeoutError` if it is still held after the wait. The same session can take
    the lock again (a poll run from inside the digest): Postgres counts the holds.
    """
    milliseconds = max(1, round(timeout_seconds * 1000))
    conn.execute("SELECT set_config('lock_timeout', %s, false)", (f"{milliseconds}ms",))
    try:
        conn.execute("SELECT pg_advisory_lock(%s)", (RUN_LOCK_KEY,))
    except psycopg.errors.LockNotAvailable as exc:
        raise RunLockTimeoutError(
            f"another poll or digest still holds the run lock after {timeout_seconds:g}s"
        ) from exc
    finally:
        conn.execute("RESET lock_timeout")
    try:
        yield
    finally:
        if not conn.closed:
            conn.execute("SELECT pg_advisory_unlock(%s)", (RUN_LOCK_KEY,))
