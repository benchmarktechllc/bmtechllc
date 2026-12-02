"""Database connections and the run lock shared by `poll` and `digest`."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from psycopg.rows import TupleRow

Connection = psycopg.Connection[TupleRow]

DATABASE_URL_VAR = "DATABASE_URL"
CONNECT_TIMEOUT_SECONDS = 10
# Session-level advisory lock key (the bytes "artagg" + 0x0001). Poll and digest take the same one.
RUN_LOCK_KEY = int.from_bytes(b"artagg\x00\x01", "big")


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
