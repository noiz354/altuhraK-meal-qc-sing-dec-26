"""Persistensi PostgreSQL penuh (SQLite dihapus 2026-11-28).

Batch lifecycle (B), offline outbox (A), audit hash chain (D), coldchain webhook (E).
DATABASE_URL wajib postgresql:// — tidak ada fallback SQLite.
"""
from __future__ import annotations

import hashlib
import json
import uuid
from datetime import datetime, timezone

import psycopg
from psycopg.rows import dict_row

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS qc_records (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL,
  verdict TEXT NOT NULL,
  confidence DOUBLE PRECISION NOT NULL,
  evidence JSONB NOT NULL,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  gate TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS kitchen_logs (
  id TEXT PRIMARY KEY,
  sppg_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  audio_ext TEXT NOT NULL,
  audio_bytes INTEGER NOT NULL,
  transcript TEXT,
  suhu_c DOUBLE PRECISION,
  porsi INTEGER,
  menu TEXT,
  kategori TEXT,
  severity INTEGER,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  gate TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs (
  seq BIGSERIAL PRIMARY KEY,
  record_id TEXT NOT NULL,
  event TEXT NOT NULL,
  prev_hash TEXT NOT NULL,
  row_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE OR REPLACE FUNCTION audit_immutable() RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is immutable';
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS audit_no_update ON audit_logs;
DROP TRIGGER IF EXISTS audit_no_delete ON audit_logs;
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_immutable();
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_immutable();

CREATE TABLE IF NOT EXISTS batches (
  batch_id TEXT PRIMARY KEY,
  sppg_id TEXT NOT NULL,
  school_id TEXT NOT NULL,
  tanggal TEXT NOT NULL,
  porsi INTEGER NOT NULL,
  status TEXT NOT NULL,
  jumlah_diterima INTEGER,
  jumlah_dibalikin INTEGER,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS waste (
  batch_id TEXT PRIMARY KEY,
  q1 INTEGER, q2 INTEGER, q3 INTEGER, q4 INTEGER,
  total_persen DOUBLE PRECISION NOT NULL,
  kuadran_terisi INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS sppg (
  id TEXT PRIMARY KEY, nama TEXT NOT NULL, alamat TEXT NOT NULL,
  kapasitas_per_hari INTEGER NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS schools (
  id TEXT PRIMARY KEY, nama TEXT NOT NULL, sppg_id TEXT NOT NULL,
  kuota_porsi_per_hari INTEGER NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS signals (
  signal_id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, source TEXT NOT NULL,
  text TEXT NOT NULL, urgency TEXT NOT NULL, cluster_id TEXT,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS pantangan (
  id TEXT PRIMARY KEY, siswa_ref TEXT NOT NULL, kategori TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS coldchain_readings (
  id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, suhu_c DOUBLE PRECISION NOT NULL,
  pelanggaran INTEGER NOT NULL, ts TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY, body_hash TEXT NOT NULL, response TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY, batch_id TEXT, photo_uri TEXT NOT NULL,
  rows JSONB NOT NULL, total_rp INTEGER NOT NULL, basis TEXT NOT NULL,
  idempotency_key TEXT, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS incidents (
  incident_id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, reported_by TEXT NOT NULL,
  symptoms JSONB NOT NULL, severity TEXT NOT NULL, status TEXT NOT NULL,
  level INTEGER NOT NULL, sent_at TIMESTAMPTZ NOT NULL, acked BOOLEAN NOT NULL,
  acked_at TIMESTAMPTZ, acked_by TEXT, escalate_at TIMESTAMPTZ, escalation_minutes INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS redistributions (
  id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, jumlah_porsi INTEGER NOT NULL,
  penerima TEXT NOT NULL, verifikasi_suhu BOOLEAN NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS live_frames (
  id TEXT PRIMARY KEY, camera_id TEXT NOT NULL, batch_id TEXT, mode TEXT NOT NULL,
  rung TEXT NOT NULL, bytes INTEGER NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
  masked INTEGER NOT NULL, captured_at TIMESTAMPTZ NOT NULL, received_at TIMESTAMPTZ NOT NULL,
  record_id TEXT
);
CREATE TABLE IF NOT EXISTS jobs (
  job_id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload JSONB NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
  result JSONB, error TEXT, idempotency_key TEXT, created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status, created_at);
CREATE INDEX IF NOT EXISTS idx_jobs_kind ON jobs(kind);
CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_idempotency ON jobs(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT, created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_outbox_status ON outbox(status, created_at);
-- F02 pgvector (ADR-0009): embedding korpus SOP/halal; pgvector/pgvector:pg17 terpasang.
-- Dimensi kolom vector(1536) = RAG_VECTOR_DIM default; HNSW butuh dimensi eksplisit.
CREATE TABLE IF NOT EXISTS sop_documents (
  id TEXT PRIMARY KEY, doc_title TEXT NOT NULL, version TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL
);
-- vector(1536) <= 2000 dimensi untuk HNSW (dimensi ikut RAG_VECTOR_DIM).
CREATE TABLE IF NOT EXISTS sop_chunks (
  id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES sop_documents(id) ON DELETE CASCADE,
  page INTEGER NOT NULL, content TEXT NOT NULL,
  embedding vector(1536) NOT NULL, model TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sop_chunks_embedding ON sop_chunks
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_sop_chunks_doc ON sop_chunks(doc_id);
-- F10 FR-1 semantic cache (ADR-0009): key = embedding prompt + hash konteks.
CREATE TABLE IF NOT EXISTS semantic_cache (
  id TEXT PRIMARY KEY, feature TEXT NOT NULL,
  prompt_embedding vector(1536) NOT NULL, context_hash TEXT NOT NULL,
  answer TEXT NOT NULL, citations JSONB NOT NULL DEFAULT '[]',
  model TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_semantic_cache_embedding ON semantic_cache
  USING hnsw (prompt_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_semantic_cache_expires ON semantic_cache(expires_at);
CREATE INDEX IF NOT EXISTS idx_semantic_cache_feature ON semantic_cache(feature);
"""

GENESIS = "0" * 64

def _now() -> str:
    return datetime.now(timezone.utc).isoformat()

def _payload(record_id: str, event: str, created_at: str) -> str:
    return json.dumps({"record_id": record_id, "event": event, "ts": created_at},
                      sort_keys=True, separators=(",", ":"))

def _normalize_ts(ts) -> str:
    """Samakan format timestamp untuk hashing.

    Postgres `TIMESTAMPTZ::text` selalu format spasi + offset short
    (`YYYY-MM-DD HH:MM:SS.ffffff+07`, mis. `2026-11-28 01:28:32.924661+07`).
    `append_audit` sekarang menyimpan format spasi yang sama, dan nilai
    datetime dari kolom dinormalisasi ke format itu juga (tanpa `T`, tanpa
    `+07:00`). Jadi hash yang disimpan dan yang dihitung verify_chain
    identik — tanpa kolom teks mentah terpisah.

    Timezone DB: host 5433 = Asia/Jakarta (+07), container mealqc-postgres =
    Etc/UTC. `_now_for_hash` memakai local tz (WIB = +07 di host ini),
    sedangkan psycopg mengembalikan TIMESTAMPTZ sebagai datetime dengan
    tzinfo sesuai TimeZone DB. _normalize_ts harus mengembalikan string
    dengan offset lokal yang SAMA dengan _now_for_hash, yaitu +07 bila
    di host ini (Asia/Jakarta). Tanpa konversi: datetime UTC->+00,
    hash mismatch.
    """
    if isinstance(ts, str):
        # '2026-11-28 01:28:32.924661+07' (Postgres) vs '2026-11-28T01:28:32.924661+07:00'
        # -> samakan dengan menghapus ':' di offset dan spasi.
        if " " in ts and "T" not in ts:
            # perbaiki offset ':00' di akhir, bila ada
            if ts.rsplit("+", 1)[-1].count(":") == 1 and len(ts.rsplit("+", 1)[-1]) == 5:
                ts = ts[:-3] + ts[-2:]
            return ts
        if "T" in ts:
            # isoformat style: ubah ke spasi Postgres
            ts = ts.replace("T", " ", 1)
            if ts.rsplit("+", 1)[-1].count(":") == 1 and len(ts.rsplit("+", 1)[-1]) == 5:
                ts = ts[:-3] + ts[-2:]
            return ts
        return ts
    try:
        from datetime import datetime
        if isinstance(ts, datetime):
            # Bangun string dengan offset lokal yang sama dengan _now_for_hash:
            # _now_for_hash memakai now(timezone.utc).astimezone() (host tz),
            # jadi normalisasi juga host tz, bukan tz DB (UTC di container).
            from datetime import timezone
            local = ts.astimezone(timezone.utc).astimezone() if ts.tzinfo else ts
            base = local.strftime("%Y-%m-%d %H:%M:%S.%f")
            offset = local.strftime("%z") or "+07"
            return base + offset[:3]
        return ts.isoformat()
    except AttributeError:
        return str(ts)

def _pool() -> psycopg.Connection | None:
    return getattr(config, "_pool", None)

def connect(dsn: str | None = None) -> psycopg.Connection:
    url = dsn or config.DATABASE_URL
    # Bila POOL_AVAILABLE, ambil dari pool (psycopg_pool.ConnectionPool);
    # bila tidak, fallback connect per request (dev/test).
    pool = _pool()
    if pool is not None and dsn is None:
        conn = pool.getconn()
        # Pastikan SCHEMA sudah jalan sekali — pool dibuat dengan min_size melakukan ini.
        return conn
    # psycopg autocommit=True: tiap statement commit sendiri -> tidak ada idle
    # transaction yang menahan AccessShareLock, jadi TRUNCATE/DELETE di fixture
    # tidak perlu antre menunggu. lock_timeout tetap safety net untuk DDL.
    conn = psycopg.connect(url, connect_timeout=5, autocommit=True)
    with conn.cursor() as cur:
        cur.execute("SET LOCAL lock_timeout = '3s'")
        cur.execute(SCHEMA)
        # Migrasi ringan untuk kolom yang ditambahkan setelah tabel dibuat:
        # tambahkan bila belum ada (idempoten).
        cur.execute("ALTER TABLE live_frames ADD COLUMN IF NOT EXISTS record_id TEXT")
    return conn

def release(conn) -> None:
    """Kembalikan koneksi pool-put-back; bila bukan dari pool, no-op (caller menutup)."""
    pool = _pool()
    if pool is not None:
        try:
            pool.putconn(conn)
        except Exception:
            pass

def _now_for_hash() -> str:
    """Satu-satunya sumber string waktu yang di-hash.

    Format persis Postgres: '2026-11-28 01:29:09.346525+07' (spasi, offset
    pendek). append_audit dan verify_chain sama-sama memakai ini, jadi hasil
    RoundTrip kolom TIMESTAMPTZ tidak lagi mengubah hash.
    """
    from datetime import datetime, timezone
    dt = datetime.now(timezone.utc).astimezone()
    base = dt.strftime("%Y-%m-%d %H:%M:%S.%f")
    offset = dt.strftime("%z") or "+07"
    return base + offset[:3]

def append_audit(conn, record_id: str, event: str) -> str:
    with conn.cursor() as cur:
        cur.execute("SELECT row_hash FROM audit_logs ORDER BY seq DESC LIMIT 1")
        last = cur.fetchone()
    prev = last[0] if last else GENESIS
    # Satu-satunya sumber string waktu yang di-hash: format Postgres.
    # verify_chain membaca kembali kolom TIMESTAMPTZ sebagai datetime dan
    # menormalisasi ke format yang sama, jadi hash selalu identik.
    created_at = _now_for_hash()
    row_hash = hashlib.sha256((prev + _payload(record_id, event, created_at)).encode()).hexdigest()
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO audit_logs(record_id, event, prev_hash, row_hash, created_at) VALUES (%s,%s,%s,%s,%s)",
            (record_id, event, prev, row_hash, created_at))
    return row_hash

def save_result(conn, *, verdict, confidence, evidence, model, prompt_version, gate):
    record_id = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO qc_records VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
            (record_id, _now(), verdict, confidence, json.dumps(list(evidence)),
             model, prompt_version, gate))
    append_audit(conn, record_id, "qc_result_created")
    conn.commit()
    return record_id

def save_kitchen_log(conn, *, sppg_id, audio_ext, audio_bytes, transcript, fields, model, prompt_version, gate):
    record_id = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO kitchen_logs VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (record_id, sppg_id, _now(), audio_ext, audio_bytes, transcript,
             fields.get("suhu_c"), fields.get("porsi"), fields.get("menu"),
             fields.get("kategori"), fields.get("severity"), model, prompt_version, gate))
    append_audit(conn, record_id, "kitchen_log_created")
    conn.commit()
    return record_id

def verify_chain(conn) -> bool:
    prev = GENESIS
    with conn.cursor() as cur:
        cur.execute("SELECT record_id, event, prev_hash, row_hash, created_at FROM audit_logs ORDER BY seq")
        for record_id, event, prev_hash, row_hash, created_at in cur.fetchall():
            expected = hashlib.sha256((prev + _payload(record_id, event, _normalize_ts(created_at))).encode()).hexdigest()
            if prev_hash != prev or row_hash != expected:
                return False
            prev = row_hash
    return True

# --- Batch lifecycle (B) + audit ---
def create_batch(conn, *, sppg_id, school_id, tanggal, porsi):
    batch_id = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO batches VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (batch_id, sppg_id, school_id, tanggal, porsi, "dikirim", None, None, _now(), None))
    append_audit(conn, batch_id, "batch_created")
    conn.commit()
    return batch_id

def get_batch(conn, batch_id):
    with conn.cursor() as cur:
        cur.execute("SELECT * FROM batches WHERE batch_id = %s", (batch_id,))
        return cur.fetchone()

def transition(conn, batch_id, to, jumlah=None, idempotency_key=None):
    with conn.cursor() as cur:
        cur.execute("SELECT status FROM batches WHERE batch_id = %s", (batch_id,))
        row = cur.fetchone()
    if not row:
        raise KeyError("not_found")
    if idempotency_key:
        with conn.cursor() as cur:
            cur.execute("SELECT response FROM idempotency_keys WHERE key = %s", (idempotency_key,))
            seen = cur.fetchone()
        if seen:
            return ("exists", row[0])
    return ("ok", row[0])

def set_status(conn, batch_id, status, jumlah=None):
    with conn.cursor() as cur:
        if jumlah is not None:
            cur.execute(
                "UPDATE batches SET status=%s, jumlah_diterima=COALESCE(%s, jumlah_diterima), "
                "jumlah_dibalikin=COALESCE(%s, jumlah_dibalikin), updated_at=%s WHERE batch_id=%s",
                (status, jumlah if status == "diterima" else None,
                 jumlah if status == "dibalikkan" else None, _now(), batch_id))
        else:
            cur.execute("UPDATE batches SET status=%s, updated_at=%s WHERE batch_id=%s",
                        (status, _now(), batch_id))
    append_audit(conn, batch_id, f"batch_transition:{status}")
    conn.commit()

def put_waste(conn, batch_id, q1=None, q2=None, q3=None, q4=None):
    with conn.cursor() as cur:
        cur.execute("SELECT status FROM batches WHERE batch_id = %s", (batch_id,))
        st = cur.fetchone()
    if not st:
        raise KeyError("not_found")
    if st[0] != "diterima":
        raise PermissionError("batch_not_received")
    vals = [v for v in [q1, q2, q3, q4] if v is not None]
    total = (sum(vals) / len(vals)) if vals else 0.0
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO waste VALUES (%s,%s,%s,%s,%s,%s,%s,%s) "
            "ON CONFLICT(batch_id) DO UPDATE SET q1 = COALESCE(EXCLUDED.q1, waste.q1), "
            "q2 = COALESCE(EXCLUDED.q2, waste.q2), q3 = COALESCE(EXCLUDED.q3, waste.q3), "
            "q4 = COALESCE(EXCLUDED.q4, waste.q4), total_persen = EXCLUDED.total_persen, "
            "kuadran_terisi = EXCLUDED.kuadran_terisi, updated_at = EXCLUDED.updated_at",
            (batch_id, q1, q2, q3, q4, total, len(vals), _now()))
    conn.commit()
    return {"batch_id": batch_id, "total_persen": total, "kuadran_terisi": len(vals)}

# --- SPPG / Schools ---
def create_sppg(conn, nama, alamat, kapasitas_per_hari):
    sid = "SPPG-" + uuid.uuid4().hex[:6].upper()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO sppg VALUES (%s,%s,%s,%s,%s,%s)",
                    (sid, nama, alamat, kapasitas_per_hari, "terdaftar", _now()))
    conn.commit()
    return sid

def create_school(conn, nama, sppg_id, kuota_porsi_per_hari):
    sid = "SCH-" + uuid.uuid4().hex[:6].upper()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO schools VALUES (%s,%s,%s,%s,%s,%s)",
                    (sid, nama, sppg_id, kuota_porsi_per_hari, "terdaftar", _now()))
    conn.commit()
    return sid

# --- Pantangan (P4) ---
def create_pantangan(conn, siswa_ref, kategori):
    pid = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute("INSERT INTO pantangan VALUES (%s,%s,%s,%s)", (pid, siswa_ref, kategori, _now()))
    conn.commit()
    return pid

# --- Live F11: retensi frame (FR-6) ---
def purge_live_frames(conn, days: int = 30) -> int:
    """Hapus baris live_frames yang received_at lebih tua dari `days` hari.

    Idempoten: run kedua menambah 0 baris audit bila tidak ada baris baru.
    Tulis audit frame_purged untuk setiap frame yang dihapus.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM live_frames WHERE received_at < now() - (%s || ' days')::interval", (str(days),))
        ids = [r[0] for r in cur.fetchall()]
    for fid in ids:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM live_frames WHERE id = %s", (fid,))
        append_audit(conn, fid, "frame_purged")
    conn.commit()
    return len(ids)

# --- Coldchain webhook (E) ---
def save_reading(conn, batch_id, suhu_c, ts):
    from app.coldchain.webhook import suhu_pelanggaran
    rid = uuid.uuid4().hex
    viol = 1 if suhu_pelanggaran(suhu_c) else 0
    with conn.cursor() as cur:
        cur.execute("INSERT INTO coldchain_readings VALUES (%s,%s,%s,%s,%s)", (rid, batch_id, suhu_c, viol, ts))
    append_audit(conn, rid, "coldchain_reading")
    conn.commit()
    return rid, viol

# --- Jobs + Outbox (durable async) ---
def create_job(conn, *, kind: str, payload: dict | None = None, idempotency_key: str | None = None) -> str:
    """Buat job pending; idempoten via idempotency_key (ada -> return job_id sama)."""
    job_id = uuid.uuid4().hex
    if idempotency_key:
        with conn.cursor() as cur:
            cur.execute("SELECT job_id FROM jobs WHERE idempotency_key = %s", (idempotency_key,))
            seen = cur.fetchone()
            if seen:
                return seen[0]
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO jobs(job_id, kind, payload, status, attempts, idempotency_key, created_at, updated_at) "
            "VALUES (%s,%s,%s,'pending',0,%s,%s,%s)",
            (job_id, kind, json.dumps(payload or {}), idempotency_key, _now(), _now()))
    append_audit(conn, job_id, "job_created")
    conn.commit()
    return job_id

def get_job(conn, job_id: str):
    with conn.cursor() as cur:
        cur.execute("SELECT job_id, kind, payload, status, attempts, result, error, idempotency_key, created_at, updated_at FROM jobs WHERE job_id = %s", (job_id,))
        return cur.fetchone()

def update_job(conn, job_id: str, *, status: str, result: dict | None = None, error: str | None = None, attempts: int | None = None):
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE jobs SET status=%s, result=%s, error=%s, attempts=COALESCE(%s, attempts), updated_at=%s WHERE job_id=%s",
            (status, json.dumps(result) if result is not None else None, error, attempts, _now(), job_id))
    conn.commit()

def list_jobs(conn, *, status: str | None = None, kind: str | None = None, limit: int = 50):
    with conn.cursor() as cur:
        if status and kind:
            cur.execute("SELECT job_id, kind, status, attempts, created_at, updated_at FROM jobs WHERE status=%s AND kind=%s ORDER BY created_at DESC LIMIT %s", (status, kind, min(200, max(1, limit))))
        elif status:
            cur.execute("SELECT job_id, kind, status, attempts, created_at, updated_at FROM jobs WHERE status=%s ORDER BY created_at DESC LIMIT %s", (status, min(200, max(1, limit))))
        elif kind:
            cur.execute("SELECT job_id, kind, status, attempts, created_at, updated_at FROM jobs WHERE kind=%s ORDER BY created_at DESC LIMIT %s", (kind, min(200, max(1, limit))))
        else:
            cur.execute("SELECT job_id, kind, status, attempts, created_at, updated_at FROM jobs ORDER BY created_at DESC LIMIT %s", (min(200, max(1, limit)),))
        return cur.fetchall()

def create_outbox(conn, *, kind: str, payload: dict) -> str:
    oid = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO outbox(id, kind, payload, status, attempts, created_at, updated_at) VALUES (%s,%s,%s,'pending',0,%s,%s)",
            (oid, kind, json.dumps(payload), _now(), _now()))
    conn.commit()
    return oid

def list_outbox(conn, *, status: str | None = "pending", limit: int = 50):
    with conn.cursor() as cur:
        if status:
            cur.execute("SELECT id, kind, payload, status, attempts, last_error, created_at FROM outbox WHERE status=%s ORDER BY created_at ASC LIMIT %s", (status, min(200, max(1, limit))))
        else:
            cur.execute("SELECT id, kind, payload, status, attempts, last_error, created_at FROM outbox ORDER BY created_at ASC LIMIT %s", (min(200, max(1, limit)),))
        return cur.fetchall()

def update_outbox(conn, oid: str, *, status: str, last_error: str | None = None, attempts: int | None = None):
    with conn.cursor() as cur:
        cur.execute("UPDATE outbox SET status=%s, last_error=%s, attempts=COALESCE(%s, attempts), updated_at=%s WHERE id=%s",
                    (status, last_error, attempts, _now(), oid))
    conn.commit()
