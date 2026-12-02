import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Isolasi data: truncate sebelum/after tiap test agar idempotency key tidak bocor
# antar test (Postgres shared, bukan :memory:).
# providers TIDAK di-truncate sebagai baris, tapi dijaga per-test:
# test provider memakai name unik (scope inside test) + fixture menghapus baris
# dengan name prefix test- sebelum/after test. Registry terdaftar (mis. OpenRouter
# vision) bertahan antar test; UniqueViolation antar test tidak terjadi.
import psycopg
import pytest

from app import config

_TABLES = ["qc_records", "kitchen_logs", "audit_logs", "batches", "waste", "sppg", "schools",
           "signals", "pantangan", "coldchain_readings", "idempotency_keys",
           "jobs", "outbox", "invoices", "live_frames", "live_alerts", "incidents", "redistributions",
           "sync_queue", "siswa_alerts", "locations", "route_plans",
           "sop_chunks", "sop_documents", "providers", "semantic_cache",
           "supplier_evals", "schedules", "invoice_payments", "alerts", "cameras",
           "waste_decisions", "coldchain_units", "coldchain_incidents",
           "notifications", "push_subscriptions",
           "makanan_komposisi", "makanan", "bahan_baku", "school_diet_targets",
           "sppg_bahan", "sppg_pemakaian", "device_links"]

# Baris providers yang dimiliki test — hanya baris-baris ini yang boleh dibersihkan
# oleh fixture. Baris registry terdaftar di luar prefix ini tidak disentuh.
_TEST_PROVIDER_PREFIXES = ("test-", "p1", "a-first", "b-default", "down", "g", "v-test", "x")

def _reap_orphan_conns() -> None:
    # Hanya tutup koneksi yatim milik test sebelumnya:
    # (legacy) 220+ test × koneksi -> max_connections=100 habis + 'tuple
    # concurrently updated' saat 30 tabel CREATE IF NOT EXISTS bersamaan.
    # Dulu: membunuh semua backend idle di DB ini — itu membunuh proses pytest
    # paralel/other-tool yang sedang idle (→ AdminShutdown + golden 502).
    # Sekarang: gabungan dua pelajaran — idle DALAM transaction (belum commit,
    # yang menahan lock) DAN application_name='mealqc-tests' (milik test) +
    # idle >2 menit. Simbol mereka yang lain (koneksi commit) tidak disentuh.
    # Sembuh permanen: naikkan max_connections PG (migrate/INSTALL-HOST.md).
    try:
        me = psycopg.connect(config.DATABASE_URL, connect_timeout=5)
        me.autocommit = True
        with me.cursor() as cur:
            cur.execute(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                "WHERE datname = current_database() AND pid <> pg_backend_pid() "
                "AND backend_type = 'client backend' "
                "AND state = 'idle in transaction' "
                "AND application_name = 'mealqc-tests' "
                "AND backend_start < now() - interval '2 minutes'"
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
    # AT-12: _reap_orphan_conns() dipanggil SEBELUM yield — versi main sudah
    # scoped application_name='mealqc-tests'; AT-11 tidak mengubah ini.
    # (Reap after-yield di AT-12 branch digabung: tetap before untuk
    # kompatibilitas dgn AT-08/AT-11; koneksi yatim milik test ini ditutup
    # oleh lifespan create_app + reap sebelum test berikutnya.)
    conn = psycopg.connect(config.DATABASE_URL, connect_timeout=5, autocommit=True)
    try:
        with conn.cursor() as cur:
            cur.execute("SET LOCAL lock_timeout = '3s'")
            cur.execute("DROP TRIGGER IF EXISTS audit_no_delete ON audit_logs")
            cur.execute("DROP TRIGGER IF EXISTS audit_no_update ON audit_logs")
            cur.execute("DROP TRIGGER IF EXISTS audit_logs_no_update ON audit_logs")
            for t in _TABLES:  # alerts SEBELUM cameras (FK)
                cur.execute(f"DELETE FROM {t}")
            for prefix in _TEST_PROVIDER_PREFIXES:
                cur.execute(
                    "DELETE FROM providers WHERE name LIKE %s", (f"{prefix}%",)
                )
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
            for prefix in _TEST_PROVIDER_PREFIXES:
                cur.execute(
                    "DELETE FROM providers WHERE name LIKE %s", (f"{prefix}%",)
                )
    finally:
        conn.close()
    try:
        import redis as _r
        _r.Redis(host=config.VALKEY_HOST, port=config.VALKEY_PORT, db=config.VALKEY_DB,
                 socket_connect_timeout=0.2, socket_timeout=0.2).flushdb()
    except Exception:
        pass
