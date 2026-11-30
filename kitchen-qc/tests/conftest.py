import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Isolasi data: truncate sebelum/after tiap test agar idempotency key tidak bocor
# antar test (Postgres shared, bukan :memory:).
import psycopg
import pytest

from app import config

_TABLES = ["qc_records", "kitchen_logs", "audit_logs", "batches", "waste", "sppg", "schools",
           "signals", "pantangan", "coldchain_readings", "idempotency_keys",
           "jobs", "outbox", "invoices", "live_frames", "live_alerts", "incidents", "redistributions", "providers",
           "sync_queue", "siswa_alerts", "locations", "route_plans"]

def _reap_orphan_conns() -> None:
    # Hanya tutup koneksi idle-in-transaction yatim dari test sebelumnya;
    # koneksi idle yang sudah di-commit (fixture test ini) tidak disentuh.
    try:
        me = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
        me.autocommit = True
        with me.cursor() as cur:
            cur.execute(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                "WHERE datname = current_database() AND pid <> pg_backend_pid() "
                "AND backend_type = 'client backend' "
                "AND state = 'idle in transaction'"
            )
            cur.fetchall()
        me.close()
    except Exception:
        pass

@pytest.fixture(autouse=True)
def _truncate_tables():
    # DBA: TRUNCATE butuh AccessExclusiveLock -> antre di belakang idle
    # transaction. Pakai DELETE per tabel (RowExclusiveLock, tidak antre
    # di belakang transaksi idle) + autocommit per statement. Akibatnya
    # fixture tidak perlu lock, dan koneksi app tidak menahan apa pun.
    # Trigger immutable di audit_logs menahan DELETE — cabut dulu.
    # Juga flush Valkey rate-limit/cache antar test (agar test tidak kena 429 bersama).
    _reap_orphan_conns()
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5, autocommit=True)
    try:
        with conn.cursor() as cur:
            cur.execute("SET LOCAL lock_timeout = '3s'")
            cur.execute("DROP TRIGGER IF EXISTS audit_no_delete ON audit_logs")
            cur.execute("DROP TRIGGER IF EXISTS audit_no_update ON audit_logs")
            cur.execute("DROP TRIGGER IF EXISTS audit_logs_no_update ON audit_logs")
            for t in _TABLES:  # alerts SEBELUM cameras (FK)
                cur.execute(f"DELETE FROM {t}")
    except Exception:
        pass
    try:
        import redis as _r
        _r.Redis(host=config.VALKEY_HOST, port=config.VALKEY_PORT, db=config.VALKEY_DB,
                 socket_connect_timeout=0.2, socket_timeout=0.2).flushdb()
    except Exception:
        pass
    yield
    try:
        if conn.closed:
            conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5, autocommit=True)
        with conn.cursor() as cur:
            cur.execute("SET LOCAL lock_timeout = '3s'")
            cur.execute("DROP TRIGGER IF EXISTS audit_no_delete ON audit_logs")
            cur.execute("DROP TRIGGER IF EXISTS audit_no_update ON audit_logs")
            cur.execute("DROP TRIGGER IF EXISTS audit_logs_no_update ON audit_logs")
            for t in _TABLES:  # alerts SEBELUM cameras (FK)
                cur.execute(f"DELETE FROM {t}")
    finally:
        conn.close()
    try:
        import redis as _r
        _r.Redis(host=config.VALKEY_HOST, port=config.VALKEY_PORT, db=config.VALKEY_DB,
                 socket_connect_timeout=0.2, socket_timeout=0.2).flushdb()
    except Exception:
        pass
