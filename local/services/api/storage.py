"""Single-workspace storage. SQL strings are internal constants only."""

import os, sqlite3
from contextlib import contextmanager
from packages.engine.core import ROOT

dsn = os.getenv("AERO_DATABASE_URL")
if dsn:
    import psycopg
    from psycopg.rows import dict_row

    Conflict = psycopg.IntegrityError
else:
    Conflict = sqlite3.IntegrityError


class Store:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, sql, args=()):
        return self.connection.execute(sql.replace("?", "%s") if dsn else sql, args)

    def insert(self, sql, args):
        if dsn:
            return self.execute(sql + " RETURNING id", args).fetchone()["id"]
        return self.execute(sql, args).lastrowid


@contextmanager
def connect(write=False):
    if dsn:
        c = psycopg.connect(dsn, connect_timeout=8, row_factory=dict_row)
    else:
        c = sqlite3.connect(
            os.getenv("AERO_DB", str(ROOT / "ops/reviews.sqlite")), timeout=10
        )
        c.row_factory = sqlite3.Row
    try:
        if write:
            # Serialise creation of new runs and sign-off on the latest run.
            c.execute(
                "SELECT pg_advisory_xact_lock(474152)" if dsn else "BEGIN IMMEDIATE"
            )
        yield Store(c)
        c.commit()
    except Exception:
        c.rollback()
        raise
    finally:
        c.close()


def migrate():
    pk = "BIGSERIAL PRIMARY KEY" if dsn else "INTEGER PRIMARY KEY"
    with connect(True) as c:
        c.execute(
            f"CREATE TABLE IF NOT EXISTS runs(id {pk},inputs TEXT,result TEXT,created TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
        )
        c.execute(
            f"CREATE TABLE IF NOT EXISTS decisions(id {pk},run_id BIGINT UNIQUE REFERENCES runs(id),choice TEXT,action TEXT,note TEXT,created TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
        )
