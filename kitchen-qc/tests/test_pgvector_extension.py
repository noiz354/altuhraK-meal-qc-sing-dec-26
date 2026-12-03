"""Bukti: Cloud SQL mendukung pgvector —Meal QC (altuhrak-meal-qc-sing-dec-26).

Di lokal lolos karena image `pgvector/pgvector:pg17` sudah membawa extension.
Di Cloud SQL (POSTGRES_17 dari terraform), `vector` tidak otomatis aktif.
Schema aplikasi hardcode `vector(1024)` + index HNSW di `store.py` SCHEMA
— tanpa `CREATE EXTENSION`, `CREATE TABLE sop_chunks` gagal
`UndefinedObject: type "vector" does not exist` (jebakan O1, §12.3).

Test ini memverifikasi dua hal:
1. extension `vector` dan `pgcrypto` sudah terpasang di database,
2. probe `SELECT '[1,2,3]'::vector` berhasil (tipe dikenali),
3. tabel `sop_chunks` / `semantic_cache` dari SCHEMA ter-create dengan
   kolom `vector(1024)` + index HNSW (pilihan di API sebelum deploy).

Definisi `CREATE EXTENSION` sekarang berasal dari DUA tempat:
 - terraform `infra/terraform/gcp/data.tf` resource `null_resource.create_extension_vector`
   (jaring pengaman sebelum Cloud Run start), dan
 - `kitchen-qc/app/store.py` di blok `connect()` sebelum `cur.execute(SCHEMA)`.
"""
import psycopg
import psycopg.rows

from app import config
from app.store import connect


def _dsn() -> str:
    return config.DATABASE_URL


def test_pgvector_ada():
    """Extension vector terpasang (O1: harus sebelum API start)."""
    with psycopg.connect(_dsn(), row_factory=psycopg.rows.dict_row) as conn:
        r = conn.execute(
            "SELECT extname, extversion FROM pg_extension WHERE extname='vector'"
        ).fetchone()
        assert r and r["extversion"], "extension vector belum dipasang"


def test_pgcrypto_ada():
    """Extension pgcrypto terpasang (dipakai audit hash / gen_random_uuid)."""
    with psycopg.connect(_dsn(), row_factory=psycopg.rows.dict_row) as conn:
        r = conn.execute(
            "SELECT extname, extversion FROM pg_extension WHERE extname='pgcrypto'"
        ).fetchone()
        assert r and r["extversion"], "extension pgcrypto belum dipasang"


def test_probe_vector_type():
    """Probe: tipe vector dikenali (tanpa ini CREATE TABLE gagal UndefinedObject)."""
    with psycopg.connect(_dsn(), row_factory=psycopg.rows.dict_row) as conn:
        conn.execute("SELECT '[1,2,3]'::vector")


def test_tabel_vector_sudah_tercreate():
    """SCHEMA dari store.py sudah membuat sop_chunks/semantic_cache dengan vector(1024)."""
    # connect() memicu CREATE EXTENSION + SCHEMA (idempoten).
    conn = connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT format_type(a.atttypid, a.atttypmod) FROM pg_attribute a "
                        "JOIN pg_class c ON c.oid = a.attrelid "
                        "WHERE c.relname = 'sop_chunks' AND a.attname = 'embedding'")
            row = cur.fetchone()
            assert row is not None, "tabel sop_chunks belum ada — connect()/SCHEMA belum jalan"
            assert row[0] == "vector(1024)", f"tipe embedding bukan vector(1024): {row[0]}"
            cur.execute("SELECT format_type(a.atttypid, a.atttypmod) FROM pg_attribute a "
                        "JOIN pg_class c ON c.oid = a.attrelid "
                        "WHERE c.relname = 'semantic_cache' AND a.attname = 'prompt_embedding'")
            row2 = cur.fetchone()
            assert row2[0] == "vector(1024)", f"tipe prompt_embedding bukan vector(1024): {row2[0]}"
        # index HNSW harus ada
        with conn.cursor() as cur:
            cur.execute("SELECT indexname, indexdef FROM pg_indexes "
                        "WHERE tablename IN ('sop_chunks','semantic_cache') AND indexdef LIKE '%hnsw%'")
            idx = cur.fetchall()
            assert any("idx_sop_chunks_embedding" in r[0] for r in idx), "index HNSW sop_chunks tidak ada"
            assert any("idx_semantic_cache_embedding" in r[0] for r in idx), "index HNSW semantic_cache tidak ada"
    finally:
        conn.close()
