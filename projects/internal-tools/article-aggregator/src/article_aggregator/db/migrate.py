"""Apply the numbered SQL files in `migrations/` once each, in order."""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path

from article_aggregator.db.connection import Connection

MIGRATION_FILE = re.compile(r"^\d{4}_[a-z0-9_]+\.sql$")
# Transaction-level lock so two concurrent `migrate` runs apply each file once.
MIGRATE_LOCK_KEY = int.from_bytes(b"artagg\x00\x02", "big")


class MigrationError(Exception):
    pass


@dataclass(frozen=True)
class Migration:
    version: str
    sql: str

    @property
    def checksum(self) -> str:
        return hashlib.sha256(self.sql.encode("utf-8")).hexdigest()


def load_migrations(migrations_dir: Path) -> list[Migration]:
    if not migrations_dir.is_dir():
        raise MigrationError(f"{migrations_dir}: migrations directory not found")
    migrations: list[Migration] = []
    for path in sorted(migrations_dir.glob("*.sql")):
        if not MIGRATION_FILE.match(path.name):
            raise MigrationError(f"{path}: name must look like 0001_description.sql")
        migrations.append(Migration(version=path.stem, sql=path.read_text(encoding="utf-8")))
    if not migrations:
        raise MigrationError(f"{migrations_dir}: no migrations found")
    return migrations


def apply_migrations(conn: Connection, migrations_dir: Path) -> list[str]:
    """Apply every pending migration in one transaction and return their versions.

    Refuses to run if an applied migration was edited or is missing from `migrations_dir`.
    """
    migrations = load_migrations(migrations_dir)
    by_version = {m.version: m for m in migrations}
    with conn.transaction():
        conn.execute("SELECT pg_advisory_xact_lock(%s)", (MIGRATE_LOCK_KEY,))
        conn.execute(
            "CREATE TABLE IF NOT EXISTS schema_migrations ("
            " version text PRIMARY KEY,"
            " checksum text NOT NULL,"
            " applied_at timestamptz NOT NULL DEFAULT now())"
        )
        rows = conn.execute("SELECT version, checksum FROM schema_migrations").fetchall()
        applied: dict[str, str] = {version: checksum for version, checksum in rows}
        for version, checksum in sorted(applied.items()):
            migration = by_version.get(version)
            if migration is None:
                raise MigrationError(
                    f"database has migration {version}, which is not in {migrations_dir}"
                )
            if migration.checksum != checksum:
                raise MigrationError(
                    f"migration {version} was edited after it was applied; "
                    "revert it and add a new migration instead"
                )
        pending = [m for m in migrations if m.version not in applied]
        for migration in pending:
            # bytes, not str: the SQL comes from a file, and a file may hold several statements.
            conn.execute(migration.sql.encode("utf-8"))
            conn.execute(
                "INSERT INTO schema_migrations (version, checksum) VALUES (%s, %s)",
                (migration.version, migration.checksum),
            )
    return [m.version for m in pending]
