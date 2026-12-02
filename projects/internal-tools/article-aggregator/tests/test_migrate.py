from __future__ import annotations

import shutil
from pathlib import Path

import pytest

from article_aggregator.db.connection import Connection
from article_aggregator.db.migrate import MigrationError, apply_migrations, load_migrations

from .conftest import MIGRATIONS


def tables(conn: Connection) -> set[str]:
    rows = conn.execute(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()"
    ).fetchall()
    return {name for (name,) in rows}


def test_migrate_creates_spec_tables_and_is_idempotent(empty_db: Connection) -> None:
    assert apply_migrations(empty_db, MIGRATIONS) == ["0001_initial"]
    assert {"feeds", "articles", "article_keys", "digests", "schema_migrations"} <= tables(empty_db)
    assert apply_migrations(empty_db, MIGRATIONS) == []
    assert apply_migrations(empty_db, MIGRATIONS) == []


def test_migrate_applies_only_new_files(empty_db: Connection, tmp_path: Path) -> None:
    migrations = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, migrations)
    apply_migrations(empty_db, migrations)
    (migrations / "0002_extra.sql").write_text("CREATE TABLE extra (id int);", encoding="utf-8")
    assert apply_migrations(empty_db, migrations) == ["0002_extra"]
    assert "extra" in tables(empty_db)


def test_migrate_refuses_an_edited_applied_migration(empty_db: Connection, tmp_path: Path) -> None:
    migrations = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, migrations)
    apply_migrations(empty_db, migrations)
    initial = migrations / "0001_initial.sql"
    initial.write_text(initial.read_text(encoding="utf-8") + "\n-- edited\n", encoding="utf-8")
    with pytest.raises(MigrationError, match="0001_initial was edited"):
        apply_migrations(empty_db, migrations)


def test_migrate_refuses_when_an_applied_migration_is_missing(
    empty_db: Connection, tmp_path: Path
) -> None:
    migrations = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, migrations)
    (migrations / "0002_extra.sql").write_text("CREATE TABLE extra (id int);", encoding="utf-8")
    apply_migrations(empty_db, migrations)
    (migrations / "0002_extra.sql").unlink()
    with pytest.raises(MigrationError, match="0002_extra, which is not in"):
        apply_migrations(empty_db, migrations)


def test_failed_migration_applies_nothing(empty_db: Connection, tmp_path: Path) -> None:
    migrations = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, migrations)
    (migrations / "0002_broken.sql").write_text("CREATE TABLE oops (;", encoding="utf-8")
    with pytest.raises(Exception, match="syntax error"):
        apply_migrations(empty_db, migrations)
    assert "feeds" not in tables(empty_db)


def test_load_migrations_rejects_bad_names(tmp_path: Path) -> None:
    (tmp_path / "initial.sql").write_text("SELECT 1;", encoding="utf-8")
    with pytest.raises(MigrationError, match="0001_description.sql"):
        load_migrations(tmp_path)


def test_load_migrations_needs_a_directory(tmp_path: Path) -> None:
    with pytest.raises(MigrationError, match="not found"):
        load_migrations(tmp_path / "missing")
