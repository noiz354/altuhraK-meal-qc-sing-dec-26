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
  gate TEXT NOT NULL,
  batch_id TEXT
);
CREATE TABLE IF NOT EXISTS photo_uploads (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL,
  batch_id TEXT,
  quarter TEXT,
  client_id TEXT NOT NULL,
  filename TEXT NOT NULL DEFAULT '',
  bytes INTEGER NOT NULL DEFAULT 0,
  dhash TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_photo_uploads_client_id ON photo_uploads(client_id);
CREATE TABLE IF NOT EXISTS inspections (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL,
  batch_id TEXT NOT NULL DEFAULT '',
  quarter TEXT NOT NULL DEFAULT '',
  human_band TEXT NOT NULL DEFAULT '',
  human_note TEXT NOT NULL DEFAULT '',
  verdict TEXT NOT NULL DEFAULT 'needs_review',
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0,
  evidence JSONB NOT NULL DEFAULT '[]',
  model TEXT NOT NULL DEFAULT '',
  prompt_version TEXT NOT NULL DEFAULT ''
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
-- AT-11 Slice 2: asal-usul rekaman (nyata|sintetis|tidak_diketahui).
ALTER TABLE waste ADD COLUMN IF NOT EXISTS sumber_data TEXT NOT NULL DEFAULT 'tidak_diketahui';
-- AT-11 Slice 3: estimasi gizi foto (bukan nilai TKPI/AKG; tabel sendiri).
CREATE TABLE IF NOT EXISTS nutrition_photo_estimates (
  id TEXT PRIMARY KEY, estimasi JSONB NOT NULL, model TEXT NOT NULL DEFAULT '',
  prompt_version TEXT NOT NULL DEFAULT '', catatan TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL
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
-- F14 rute pasok: satu baris per SPPG (upsert), relasi ke supplier + sekolah.
CREATE TABLE IF NOT EXISTS routes (
  sppg_id TEXT PRIMARY KEY, supplier TEXT NOT NULL,
  sekolah_ids JSONB NOT NULL DEFAULT '[]', updated_at TIMESTAMPTZ NOT NULL
);
-- AT-11: kolom aditif pemasok berkoordinat (null = tak diketahui, bukan 0).
ALTER TABLE routes ADD COLUMN IF NOT EXISTS suppliers JSONB NOT NULL DEFAULT '[]';
-- F15 jadwal mingguan: satu baris per sppg+tanggal (upsert).
CREATE TABLE IF NOT EXISTS schedules (
  sppg_id TEXT NOT NULL, tanggal TEXT NOT NULL, menu TEXT NOT NULL,
  porsi INTEGER NOT NULL, updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (sppg_id, tanggal)
);
-- F19 evaluasi supplier: banyak baris per supplier, hasil observasi (bukan vonis).
CREATE TABLE IF NOT EXISTS supplier_evals (
  id TEXT PRIMARY KEY, supplier_id TEXT NOT NULL, hasil TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_supplier_evals_supplier ON supplier_evals(supplier_id, created_at);
-- F21 pembayaran nota: status menunggu->dibayar; idempoten via cek status.
CREATE TABLE IF NOT EXISTS invoice_payments (
  invoice_id TEXT PRIMARY KEY, status TEXT NOT NULL,
  paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL
);
-- F04 pengajuan pemerintah: status bayar instansi + janji bayar (aditif).
CREATE TABLE IF NOT EXISTS invoice_pengajuan (
  invoice_id TEXT PRIMARY KEY, status_bayar TEXT NOT NULL DEFAULT 'diajukan',
  janji_bayar_tanggal TEXT, catatan TEXT,
  diajukan_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL
);
-- CCTV-03: kamera dapur + alert YOLO (dedup 30 dtk per camera+zone via dedup_key).
CREATE TABLE IF NOT EXISTS cameras (
  id TEXT PRIMARY KEY, dapur_id TEXT NOT NULL, name TEXT NOT NULL,
  rtsp_url TEXT NOT NULL, hls_url TEXT NOT NULL, webrtc_url TEXT NOT NULL,
  zone TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1,
  desired_state TEXT NOT NULL DEFAULT 'stopped', runtime_state TEXT NOT NULL DEFAULT 'stopped',
  last_error TEXT, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, camera_id TEXT NOT NULL REFERENCES cameras(id),
  zone TEXT NOT NULL, class TEXT NOT NULL, confidence DOUBLE PRECISION NOT NULL,
  bbox_seq JSONB NOT NULL DEFAULT '[]', dedup_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_alerts_camera_created ON alerts(camera_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_zone_created ON alerts(zone, created_at DESC);
-- Discovery kamera live: snapshot terakhir per kamera (tanpa ketik ID).
CREATE TABLE IF NOT EXISTS cctv_snapshots (
  camera_id TEXT PRIMARY KEY REFERENCES cameras(id) ON DELETE CASCADE,
  frame_id TEXT NOT NULL, captured_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS coldchain_readings (
  id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, suhu_c DOUBLE PRECISION NOT NULL,
  pelanggaran INTEGER NOT NULL, ts TEXT NOT NULL
);
-- Klip dapur + digest kepatuhan (record + digest untuk frontend/dapur).
CREATE TABLE IF NOT EXISTS compliance_videos (
  id TEXT PRIMARY KEY, sppg_id TEXT NOT NULL, filename TEXT NOT NULL,
  bytes INTEGER NOT NULL DEFAULT 0, duration_s DOUBLE PRECISION NOT NULL DEFAULT 0,
  job_id TEXT, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS compliance_results (
  id TEXT PRIMARY KEY, video_id TEXT NOT NULL REFERENCES compliance_videos(id) ON DELETE CASCADE,
  hasil JSONB NOT NULL DEFAULT '{}', created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_compliance_results_video ON compliance_results(video_id, created_at DESC);
CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY, body_hash TEXT NOT NULL, response TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY, batch_id TEXT, photo_uri TEXT NOT NULL,
  rows JSONB NOT NULL, total_rp INTEGER NOT NULL, basis TEXT NOT NULL,
  idempotency_key TEXT, created_at TIMESTAMPTZ NOT NULL
);
-- Trace supplier Fase 1 (0009): 1 invoice = 1 supplier + bayar supplier + susut.
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS supplier_id TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_invoices_supplier') THEN
    ALTER TABLE invoices
      ADD CONSTRAINT fk_invoices_supplier
      FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT
      NOT VALID;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_invoices_supplier ON invoices(supplier_id);
CREATE TABLE IF NOT EXISTS supplier_payments (
  invoice_id TEXT PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE,
  supplier_id TEXT NOT NULL REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
  total_rp INTEGER NOT NULL CHECK (total_rp >= 0),
  metode TEXT NOT NULL DEFAULT 'transfer',
  status TEXT NOT NULL DEFAULT 'lunas' CHECK (status IN ('lunas', 'batal')),
  paid_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_supplier_payments_supplier ON supplier_payments(supplier_id, paid_at);
CREATE TABLE IF NOT EXISTS bahan_susut (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(supplier_id) ON DELETE RESTRICT,
  bahan_kode TEXT NOT NULL,
  satuan TEXT NOT NULL CHECK (satuan IN ('g','kg','ml','L','pcs','sdm','sdt')),
  terima NUMERIC NOT NULL CHECK (terima >= 0),
  pakai NUMERIC NOT NULL CHECK (pakai >= 0),
  sisa_opname NUMERIC NOT NULL CHECK (sisa_opname >= 0),
  susut NUMERIC NOT NULL,
  invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL,
  CHECK (susut = terima - pakai - sisa_opname)
);
CREATE INDEX IF NOT EXISTS idx_bahan_susut_supplier ON bahan_susut(supplier_id, bahan_kode, created_at);
-- AT-06: field aditif OCR per baris + revisi append-only.
-- `invoice_revisions` menyimpan hasil koreksi; `invoices.rows` = hasil OCR asli.
CREATE TABLE IF NOT EXISTS invoice_revisions (
  id TEXT PRIMARY KEY, invoice_id TEXT NOT NULL, revisi INTEGER NOT NULL,
  rows JSONB NOT NULL, total_rp INTEGER NOT NULL,
  status_total TEXT NOT NULL DEFAULT 'belum_dikonfirmasi',
  dikoreksi BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invoice_revisions_invoice ON invoice_revisions(invoice_id, revisi);
CREATE TABLE IF NOT EXISTS incidents (
  incident_id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, reported_by TEXT NOT NULL,
  symptoms JSONB NOT NULL, severity TEXT NOT NULL, status TEXT NOT NULL,
  level INTEGER NOT NULL, sent_at TIMESTAMPTZ NOT NULL, acked BOOLEAN NOT NULL,
  acked_at TIMESTAMPTZ, acked_by TEXT, escalate_at TIMESTAMPTZ, escalation_minutes INTEGER NOT NULL
);
-- AT-05 (F06/F29 control-room): tabel aditif, tabel incidents lama tidak diubah.
-- Incident cold-chain dari jalur AT-03; satu jalur masuk, tanpa sumber kedua.
CREATE TABLE IF NOT EXISTS coldchain_incidents (
  incident_id TEXT PRIMARY KEY, sensor_id TEXT NOT NULL, nama_unit TEXT,
  batch_id TEXT, suhu_puncak DOUBLE PRECISION NOT NULL, batas_ambang DOUBLE PRECISION,
  durasi_menit DOUBLE PRECISION NOT NULL DEFAULT 0,
  snapshot_ambang JSONB NOT NULL DEFAULT '{}',
  ambang_status TEXT NOT NULL DEFAULT 'belum_diputuskan',
  kondisi TEXT NOT NULL DEFAULT 'berlangsung', pengakuan TEXT NOT NULL DEFAULT 'belum',
  terdeteksi_pada TIMESTAMPTZ NOT NULL, diakui_oleh TEXT, diakui_pada TIMESTAMPTZ,
  tingkat_eskalasi INTEGER NOT NULL DEFAULT 0,
  eskalasi_berikutnya_pada TIMESTAMPTZ, pemantauan_terakhir TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coldchain_incidents_aktif
  ON coldchain_incidents(kondisi, pengakuan);
CREATE TABLE IF NOT EXISTS coldchain_units (
  sensor_id TEXT PRIMARY KEY, nama_unit TEXT,
  pembacaan_terakhir TIMESTAMPTZ, distribusi BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS redistributions (
  id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, jumlah_porsi INTEGER NOT NULL,
  penerima TEXT NOT NULL, verifikasi_suhu BOOLEAN NOT NULL, created_at TIMESTAMPTZ NOT NULL
);
-- AT-13 Slice 3: catatan keputusan waste (append-only, snapshot bukti).
CREATE TABLE IF NOT EXISTS waste_decisions (
  keputusan_id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, jenis TEXT NOT NULL,
  evidence_ref JSONB NOT NULL, snapshot JSONB NOT NULL,
  dicatat_oleh TEXT NOT NULL, waktu TIMESTAMPTZ NOT NULL,
  UNIQUE(batch_id, jenis)
);
CREATE TABLE IF NOT EXISTS live_frames (
  id TEXT PRIMARY KEY, camera_id TEXT NOT NULL, batch_id TEXT, mode TEXT NOT NULL,
  rung TEXT NOT NULL, bytes INTEGER NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
  masked INTEGER NOT NULL, captured_at TIMESTAMPTZ NOT NULL, received_at TIMESTAMPTZ NOT NULL,
  record_id TEXT
);
CREATE TABLE IF NOT EXISTS live_alerts (
  id TEXT PRIMARY KEY, camera_id TEXT NOT NULL, teks TEXT NOT NULL,
  catatan TEXT, created_at TIMESTAMPTZ NOT NULL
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
-- Siswa sync queue offline-first (2026-11-30): dedup per Idempotency-Key, SOS didahulukan.
CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY, siswa_id TEXT NOT NULL, idempotency_key TEXT NOT NULL,
  kind TEXT NOT NULL, prioritas TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'queued', payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sync_queue_key ON sync_queue(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_sync_queue_siswa ON sync_queue(siswa_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue(status, created_at);
-- Alert "jangan makan" per batch untuk SSE siswa (durable, survive reconnect).
CREATE TABLE IF NOT EXISTS siswa_alerts (
  id TEXT PRIMARY KEY, batch_id TEXT NOT NULL, school_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'jangan_makan', pesan TEXT NOT NULL DEFAULT '',
  incident_id TEXT, issued_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_siswa_alerts_batch ON siswa_alerts(batch_id, issued_at);
CREATE INDEX IF NOT EXISTS idx_siswa_alerts_school ON siswa_alerts(school_id, issued_at);
-- Notifikasi in-app + push (2026-12-01, Q-adopt-01): tabel dibuat lewat
-- kitchen-qc/migrations/0001-bootstrap-notifications.sql (ADR-0016: migrasi terpisah).
-- Bila folder migrations belum ada (bootstrap pertama), blok ini juga dieksekusi
-- untuk menjaga idempotensi `CREATE IF NOT EXISTS` di SCHEMA.
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
  url TEXT, read BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, subscription JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions(user_id);
-- F02 pgvector (ADR-0009): embedding korpus SOP/halal; pgvector/pgvector:pg17 terpasang.
-- AT-10: dimensi 1024 (model pplx-embed-v1-0.6b) — migrasi dari 1536.
-- tenant_id/sppg_id untuk isolasi multi-tenant (AT-10 edge).
CREATE TABLE IF NOT EXISTS sop_documents (
  id TEXT PRIMARY KEY, doc_title TEXT NOT NULL, version TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL,
  tenant_id TEXT NOT NULL DEFAULT '_', sppg_id TEXT
);
-- vector(1024) <= 2000 dimensi untuk HNSW (dimensi ikut RAG_VECTOR_DIM).
CREATE TABLE IF NOT EXISTS sop_chunks (
  id TEXT PRIMARY KEY, doc_id TEXT NOT NULL REFERENCES sop_documents(id) ON DELETE CASCADE,
  page INTEGER NOT NULL, content TEXT NOT NULL,
  embedding vector(1024) NOT NULL, model TEXT NOT NULL,
  tenant_id TEXT NOT NULL DEFAULT '_', sppg_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_sop_chunks_embedding ON sop_chunks
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_sop_chunks_doc ON sop_chunks(doc_id);
CREATE INDEX IF NOT EXISTS idx_sop_docs_tenant ON sop_documents(tenant_id, sppg_id);
CREATE INDEX IF NOT EXISTS idx_sop_chunks_tenant ON sop_chunks(tenant_id, sppg_id);
-- F10 FR-1 semantic cache (ADR-0009): key = embedding prompt + hash konteks.
CREATE TABLE IF NOT EXISTS semantic_cache (
  id TEXT PRIMARY KEY, feature TEXT NOT NULL,
  prompt_embedding vector(1024) NOT NULL, context_hash TEXT NOT NULL,
  answer TEXT NOT NULL, citations JSONB NOT NULL DEFAULT '[]',
  model TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL, expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_semantic_cache_embedding ON semantic_cache
  USING hnsw (prompt_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY, value JSONB NOT NULL DEFAULT '{}',
  updated_by TEXT NOT NULL DEFAULT 'owner', updated_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'openai_compatible',
  base_url TEXT NOT NULL DEFAULT '',
  api_key_env TEXT NOT NULL DEFAULT 'LLM_API_KEY',
  models JSONB NOT NULL DEFAULT '{}',
  is_default BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_semantic_cache_expires ON semantic_cache(expires_at);
CREATE INDEX IF NOT EXISTS idx_semantic_cache_feature ON semantic_cache(feature);
-- Optimasi rute (riset 13 §4, ADR-0014): koordinat titik + rencana rute terakhir per SPPG/tanggal/mode.
-- kind: 'sppg' (depot) | 'school'. ref_id = id yang sama dengan batches.sppg_id / batches.school_id.
CREATE TABLE IF NOT EXISTS locations (
  kind TEXT NOT NULL, ref_id TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL, lon DOUBLE PRECISION NOT NULL,
  jam_makan TEXT, updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (kind, ref_id)
);
CREATE TABLE IF NOT EXISTS route_plans (
  sppg_id TEXT NOT NULL, tanggal TEXT NOT NULL, mode TEXT NOT NULL,
  plan JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (sppg_id, tanggal, mode)
);
-- F05 menu-plans 2 minggu (FR-1): bahan dari tkpi.csv + rencana 10 hari.
CREATE TABLE IF NOT EXISTS bahan_lokal (
  kode TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  per_100g JSONB NOT NULL DEFAULT '{}',
  harga_per_kg INTEGER NOT NULL DEFAULT 0,
  sumber TEXT NOT NULL DEFAULT 'tkpi.csv'
);
CREATE TABLE IF NOT EXISTS menu_plans (
  id TEXT PRIMARY KEY,
  sppg_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  constraints JSONB NOT NULL,
  menu_plan JSONB NOT NULL,
  shopping_list JSONB NOT NULL,
  basis TEXT NOT NULL DEFAULT 'hitung',
  gate TEXT NOT NULL DEFAULT 'needs_review'
);
CREATE INDEX IF NOT EXISTS idx_menu_plans_sppg ON menu_plans(sppg_id);
"""

GENESIS = "0" * 64

def body_hash(body: dict | str) -> str:
    """Hash payload untuk deteksi reuse Idempotency-Key dengan payload berbeda (AC-3)."""
    raw = json.dumps(body, sort_keys=True) if not isinstance(body, str) else body
    return hashlib.sha256(raw.encode()).hexdigest()


def idempotency_get(conn, key: str | None) -> tuple[str, str] | None:
    """Return (body_hash, response) atau None bila kunci belum pernah dipakai."""
    if not key:
        return None
    with conn.cursor() as cur:
        cur.execute("SELECT body_hash, response FROM idempotency_keys WHERE key = %s", (key,))
        return cur.fetchone()


def idempotency_put(conn, key: str, body: dict, response: dict) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO idempotency_keys VALUES (%s,%s,%s,%s) ON CONFLICT(key) DO NOTHING",
            (key, body_hash(body), json.dumps(response, sort_keys=True), _now()))
    conn.commit()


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


def _run_migrations(cur) -> None:
    """ADR-0016: jalankan kitchen-qc/migrations/*.sql yang belum tercatat
    di schema_migrations. Setiap file idempoten (CREATE IF NOT EXISTS)."""
    import os
    from pathlib import Path

    mig_dir = Path(os.environ.get("MIGRATIONS_DIR", "kitchen-qc/migrations"))
    if not mig_dir.is_dir():
        # Server dev dijalankan dari kitchen-qc/ (AGENTS.md §2), jadi path relatif
        # di atas tidak ketemu dan migrasi dilewati diam-diam. Fallback: folder
        # migrations di sebelah app/ (kitchen-qc/migrations).
        alt = Path(__file__).resolve().parents[1] / "migrations"
        if alt.is_dir():
            mig_dir = alt
    if not mig_dir.is_dir():
        return
    cur.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations ("
        "  version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL"
        ")"
    )
    cur.execute("SELECT version FROM schema_migrations")
    applied = {r[0] for r in cur.fetchall()}
    for path in sorted(mig_dir.glob("*.sql")):
        version = path.stem
        if version in applied:
            continue
        cur.execute(path.read_text(encoding="utf-8"))
        cur.execute(
            "INSERT INTO schema_migrations (version, applied_at) VALUES (%s, %s)",
            (version, _now()),
        )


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
    # Label koneksi agar reap yatim hanya menyentuh milik test (conftest).
    conn = psycopg.connect(url, connect_timeout=5, autocommit=True,
                            application_name="mealqc-tests")
    conn.autocommit = False
    try:
        with conn.cursor() as cur:
            # Single-flight DDL: 30 tabel CREATE IF NOT EXISTS konkuren ->
            # 'tuple concurrently updated'. Advisory lock transaksi saja.
            cur.execute("SELECT pg_advisory_xact_lock(424242)")
            cur.execute("SET LOCAL lock_timeout = '3s'")
            # pgvector + pgcrypto HARUS ada sebelum SCHEMA (O1). Schema hardcode
            # vector(1024) di baris ~324/~335 dan index HNSW; tanpa CREATE EXTENSION
            # tabel sop_chunks/semantic_cache gagal UndefinedObject.
            # Lokalnya lolos karena image pgvector/pgvector:pg17; di Cloud SQL
            # extension tidak otomatis aktif, jadi dipasang di sini (idempoten).
            # CREATE EXTENSION adalah akses database-level; user app mealqc
            # boleh melakukannya di database mealqc (Cloud SQL/ Postgres).
            cur.execute("CREATE EXTENSION IF NOT EXISTS vector")
            cur.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto")
            cur.execute(SCHEMA)
            # Migrasi ringan untuk kolom yang ditambahkan setelah tabel dibuat:
            # tambahkan bila belum ada (idempoten).
            cur.execute("ALTER TABLE live_frames ADD COLUMN IF NOT EXISTS record_id TEXT")
            # Triase batch (F08/AI triage): qc_records harus tahu batch asalnya.
            # DB lama belum punya kolom ini -> endpoint /v1/triage/{batch_id} 500.
            # Nullable: baris lama tidak punya batch; ADD COLUMN tanpa default = metadata-only.
            cur.execute("ALTER TABLE qc_records ADD COLUMN IF NOT EXISTS batch_id TEXT")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_qc_records_batch "
                        "ON qc_records(batch_id, created_at DESC)")
            # CCTV-02: kolom alert YOLO untuk DB lama (tabel alerts sesi paralel tanpa kolom ini).
            cur.execute("ALTER TABLE alerts ADD COLUMN IF NOT EXISTS alert TEXT")
            # VLM segmen: kolom hasil JSON untuk DB lama sesi paralel (skema verdict terpisah).
            cur.execute("ALTER TABLE compliance_results ADD COLUMN IF NOT EXISTS hasil JSONB NOT NULL DEFAULT '{}'")
            for col in ("worker_id", "verdict", "confidence", "model", "prompt_version", "gate"):
                try:
                    cur.execute(f"ALTER TABLE compliance_results ALTER COLUMN {col} DROP NOT NULL")
                except Exception:
                    conn.rollback()
            # AT-07 alert manual (teks bebas pengawas, tanpa skor orang).
            cur.execute("""CREATE TABLE IF NOT EXISTS live_alerts (
              id TEXT PRIMARY KEY, camera_id TEXT NOT NULL, teks TEXT NOT NULL,
              catatan TEXT, created_at TIMESTAMPTZ NOT NULL)""")
            # Migrasi AT-05: tabel cold-chain baru (CREATE IF NOT EXISTS di SCHEMA).
            # Migrasi AT-04 untuk DB lama (tabel kitchen_logs sudah ada tanpa kolom baru).
            cur.execute("ALTER TABLE kitchen_logs ADD COLUMN IF NOT EXISTS stt_ms INTEGER")
            cur.execute("ALTER TABLE kitchen_logs ADD COLUMN IF NOT EXISTS idempotency_key TEXT")
            cur.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_kitchen_logs_idem "
                        "ON kitchen_logs(idempotency_key) WHERE idempotency_key IS NOT NULL")
            # Migrasi AT-10: dimensi 1024 + tenant_id/sppg_id untuk isolasi.
            # CREATE TABLE di SCHEMA pakai dimensi baru; DB lama pakai migrasi ini.
            cur.execute(
                "ALTER TABLE sop_documents ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT '_'")
            cur.execute("ALTER TABLE sop_documents ADD COLUMN IF NOT EXISTS sppg_id TEXT")
            cur.execute(
                "ALTER TABLE sop_chunks ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT '_'")
            cur.execute("ALTER TABLE sop_chunks ADD COLUMN IF NOT EXISTS sppg_id TEXT")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_sop_docs_tenant "
                        "ON sop_documents(tenant_id, sppg_id)")
            cur.execute("CREATE INDEX IF NOT EXISTS idx_sop_chunks_tenant "
                        "ON sop_chunks(tenant_id, sppg_id)")
            # Migrasi dimensi 1536 -> 1024 (F02 pgvector, AT-10 model pplx-embed-v1-0.6b):
            # bila tipe kolom saat ini bukan vector(1024), ubah + rebuild index HNSW.
            cur.execute("""
                DO $$
                DECLARE _dim INTEGER;
                BEGIN
                    SELECT CASE WHEN format_type(a.atttypid, a.atttypmod) LIKE 'vector(%'
                        THEN split_part(split_part(format_type(a.atttypid, a.atttypmod), '(', 2), ')', 1)::int
                        ELSE -1 END
                      INTO _dim
                      FROM pg_attribute a
                      JOIN pg_class c ON c.oid = a.attrelid
                     WHERE c.relname = 'sop_chunks' AND a.attname = 'embedding';
                    IF _dim IS DISTINCT FROM 1024 THEN
                        DROP INDEX IF EXISTS idx_sop_chunks_embedding;
                        ALTER TABLE sop_chunks ALTER COLUMN embedding TYPE vector(1024) USING embedding::vector(1024);
                        CREATE INDEX IF NOT EXISTS idx_sop_chunks_embedding ON sop_chunks
                          USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
                    END IF;
                    SELECT CASE WHEN format_type(a.atttypid, a.atttypmod) LIKE 'vector(%'
                        THEN split_part(split_part(format_type(a.atttypid, a.atttypmod), '(', 2), ')', 1)::int
                        ELSE -1 END
                      INTO _dim
                      FROM pg_attribute a
                      JOIN pg_class c ON c.oid = a.attrelid
                     WHERE c.relname = 'semantic_cache' AND a.attname = 'prompt_embedding';
                    IF _dim IS DISTINCT FROM 1024 THEN
                        DROP INDEX IF EXISTS idx_semantic_cache_embedding;
                        ALTER TABLE semantic_cache ALTER COLUMN prompt_embedding TYPE vector(1024) USING prompt_embedding::vector(1024);
                        CREATE INDEX IF NOT EXISTS idx_semantic_cache_embedding ON semantic_cache
                          USING hnsw (prompt_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
                    END IF;
                END $$;""")
            # AT-06: kolom aditif invoices (skema lama tidak diubah).
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS supplier_teks TEXT")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS total_diketahui BOOLEAN NOT NULL DEFAULT FALSE")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS status_total TEXT NOT NULL DEFAULT 'belum_dikonfirmasi'")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS revisi INTEGER NOT NULL DEFAULT 1")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS dikoreksi BOOLEAN NOT NULL DEFAULT FALSE")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS alasan TEXT")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS model_vision TEXT")
            cur.execute("ALTER TABLE invoices ADD COLUMN IF NOT EXISTS klasifikasi TEXT")
            # ADR-0016: migrasi terpisah di kitchen-qc/migrations/*.sql, dilacak via
            # schema_migrations. File baru dibuat di folder itu, bukan di SCHEMA inline.
            _run_migrations(cur)
        conn.commit()
    finally:
        conn.autocommit = True
    return conn

def release(conn) -> None:
    """Kembalikan koneksi pool-put-back; bila bukan dari pool, no-op (caller menutup)."""
    pool = _pool()
    if pool is not None:
        try:
            pool.putconn(conn)
        except Exception:
            pass


def ensure_conn(dsn: str | None = None, *, conn: psycopg.Connection | None = None) -> psycopg.Connection:
    """Kembalikan koneksi yang bisa dipakai; reconnect bila closed / AdminShutdown.

    Postgres yang dibunuh ke backend (AdminShutdown/DeadlockDetected) membuat
    ``conn.closed`` True atau ``SELECT 1`` gagal. Jalur ingest/ask AT-10
    memanggil ini sebelum query, agar tidak mengejut 503 ``db_unavailable``
    untuk koneksi yatim dari proses/test lain.
    """
    open_conn = conn
    if open_conn is not None:
        try:
            if not open_conn.closed:
                with open_conn.cursor() as cur:
                    cur.execute("SELECT 1")
                    cur.fetchone()
                try:
                    open_conn.rollback()
                except Exception:
                    pass
                return open_conn
        except Exception:
            try:
                open_conn.close()
            except Exception:
                pass
    return connect(dsn=dsn)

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

def save_result(conn, *, verdict, confidence, evidence, model, prompt_version, gate, batch_id=None):
    record_id = uuid.uuid4().hex
    with conn.cursor() as cur:
        # Kolom eksplisit: urutan fisik berbeda antara DB baru (CREATE TABLE) dan
        # DB lama (batch_id ditambahkan via ALTER di akhir).
        cur.execute(
            "INSERT INTO qc_records(id, created_at, verdict, confidence, evidence, model, "
            "prompt_version, gate, batch_id) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (record_id, _now(), verdict, confidence, json.dumps(list(evidence)),
             model, prompt_version, gate, batch_id))
    append_audit(conn, record_id, "qc_result_created")
    conn.commit()
    return record_id

def save_photo_upload(conn, *, photo_id, batch_id, quarter, client_id, filename, nbytes, dhash):
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM photo_uploads WHERE client_id=%s", (client_id,))
        seen = cur.fetchone()
        if seen:
            return seen[0]
        cur.execute(
            "INSERT INTO photo_uploads(id,created_at,batch_id,quarter,client_id,filename,bytes,dhash) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT(client_id) DO NOTHING",
            (photo_id, _now(), batch_id, quarter, client_id, filename, nbytes, dhash))
        cur.execute("SELECT id FROM photo_uploads WHERE client_id=%s", (client_id,))
        got = cur.fetchone()
        if got and got[0] != photo_id:
            conn.rollback()
            return got[0]
    append_audit(conn, photo_id, "photo_uploaded")
    conn.commit()
    return photo_id

def get_qc_verdict(conn, record_id):
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, verdict, confidence, evidence, model, prompt_version, gate, created_at "
            "FROM qc_records WHERE id=%s", (record_id,))
        r = cur.fetchone()
    if not r:
        return None
    return {"id": r[0], "verdict": r[1], "confidence": r[2], "evidence": list(r[3]) if r[3] else [],
            "model": r[4], "prompt_version": r[5], "gate": r[6], "created_at": str(r[7])}

def create_inspection(conn, inspection_id: str, batch_id: str = "") -> str:
    """Daftarkan inspeksi (POST /v1/inspection) supaya estimate bisa menjawab 404.

    Tanpa baris ini inspection_id hanya hidup di respons; estimate lalu meng-upsert
    baris untuk id apa pun (audit 2026-12-02 §3 ID-17).
    """
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO inspections(id, created_at, batch_id) VALUES (%s,%s,%s) "
            "ON CONFLICT(id) DO NOTHING", (inspection_id, _now(), batch_id or ""))
    return inspection_id

def save_inspection_estimate(conn, *, inspection_id, batch_id, quarter, human_band, human_note):
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO inspections(id,created_at,batch_id,quarter,human_band,human_note) "
            "VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT(id) DO UPDATE "
            "SET human_band=EXCLUDED.human_band, human_note=EXCLUDED.human_note",
            (inspection_id, _now(), batch_id, quarter, human_band, human_note))
    append_audit(conn, inspection_id, "inspection_estimate")
    conn.commit()
    return inspection_id

def save_kitchen_log(conn, *, sppg_id, audio_ext, audio_bytes, transcript, fields, model,
                     prompt_version, gate, stt_ms=None, idempotency_key=None):
    """Simpan log dapur; idempoten: kunci sama -> return id lama tanpa insert ulang.

    Race dua pengiriman bersamaan ditanggung UNIQUE index idx_kitchen_logs_idem
    (INSERT ... ON CONFLICT DO NOTHING + SELECT ulang).
    """
    if idempotency_key:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM kitchen_logs WHERE idempotency_key = %s",
                        (idempotency_key,))
            row = cur.fetchone()
        if row:
            return row[0]
    record_id = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO kitchen_logs VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) "
            "ON CONFLICT (idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING",
            (record_id, sppg_id, _now(), audio_ext, audio_bytes, transcript,
             fields.get("suhu_c"), fields.get("porsi"), fields.get("menu"),
             fields.get("kategori"), fields.get("severity"), model, prompt_version, gate,
             stt_ms, idempotency_key))
    if idempotency_key:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM kitchen_logs WHERE idempotency_key = %s",
                        (idempotency_key,))
            row = cur.fetchone()
        if row and row[0] != record_id:
            conn.rollback()
            return row[0]
    append_audit(conn, record_id, "kitchen_log_created")
    conn.commit()
    return record_id


def get_kitchen_log(conn, log_id):
    """Satu baris kitchen_logs atau None (dict) — sumber transkrip untuk TTS."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT id, sppg_id, created_at, audio_ext, audio_bytes, transcript, stt_ms "
            "FROM kitchen_logs WHERE id = %s", (log_id,))
        row = cur.fetchone()
    if not row:
        return None
    return {"id": row[0], "sppg_id": row[1], "created_at": row[2], "audio_ext": row[3],
            "audio_bytes": row[4], "transcript": row[5], "stt_ms": row[6]}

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

def put_waste(conn, batch_id, q1=None, q2=None, q3=None, q4=None, sumber_data=None):
    # AT-11 AC-15: asal-usul rekaman. Sintetis tidak boleh naik menjadi nyata.
    with conn.cursor() as cur:
        cur.execute("SELECT status FROM batches WHERE batch_id = %s", (batch_id,))
        st = cur.fetchone()
    if not st:
        raise KeyError("not_found")
    if st[0] != "diterima":
        raise PermissionError("batch_not_received")
    if sumber_data is not None and sumber_data not in ("nyata", "sintetis"):
        raise ValueError("invalid_sumber_data")
    with conn.cursor() as cur:
        cur.execute("SELECT sumber_data FROM waste WHERE batch_id = %s", (batch_id,))
        existing = cur.fetchone()
    existing_sd = existing[0] if existing else None
    if existing_sd == "sintetis" and sumber_data == "nyata":
        raise PermissionError("sumber_data_immutable")
    vals = [v for v in [q1, q2, q3, q4] if v is not None]
    total = (sum(vals) / len(vals)) if vals else 0.0
    complete = len(vals) == 4  # Q1-Q4 lengkap -> batch selesai dihitung
    efektif = sumber_data or existing_sd or "tidak_diketahui"
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO waste(batch_id,q1,q2,q3,q4,total_persen,kuadran_terisi,updated_at,sumber_data) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) "
            "ON CONFLICT(batch_id) DO UPDATE SET q1 = COALESCE(EXCLUDED.q1, waste.q1), "
            "q2 = COALESCE(EXCLUDED.q2, waste.q2), q3 = COALESCE(EXCLUDED.q3, waste.q3), "
            "q4 = COALESCE(EXCLUDED.q4, waste.q4), total_persen = EXCLUDED.total_persen, "
            "kuadran_terisi = EXCLUDED.kuadran_terisi, updated_at = EXCLUDED.updated_at, "
            "sumber_data = EXCLUDED.sumber_data",
            (batch_id, q1, q2, q3, q4, total, len(vals), _now(), efektif))
    if complete:
        # Tutup deadlock sopir-jemput: sisa lengkap => transisi diterima->dihitung eksplisit.
        # Tidak mengubah status selain diterima; failure tidak boleh menggagalkan sisa.
        with conn.cursor() as cur:
            cur.execute("SELECT status FROM batches WHERE batch_id = %s", (batch_id,))
            now_st = cur.fetchone()
        if now_st and now_st[0] == "diterima":
            append_audit(conn, batch_id, "batch_transition:dihitung")
            with conn.cursor() as cur:
                cur.execute("UPDATE batches SET status='dihitung', updated_at=%s WHERE batch_id=%s", (_now(), batch_id))
    conn.commit()
    return {"batch_id": batch_id, "total_persen": total, "kuadran_terisi": len(vals),
            "sumber_data": efektif,
            "status": "dihitung" if complete else st[0]}

# --- AT-11 Slice 3: estimasi gizi foto (tabel sendiri, bukan tabel TKPI) ---
def save_nutrition_estimate(conn, estimasi, model="", prompt_version=""):
    import uuid as _uuid
    eid = "NFE-" + _uuid.uuid4().hex[:8].upper()
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO nutrition_photo_estimates(id,estimasi,model,prompt_version,created_at) "
            "VALUES (%s,%s,%s,%s,%s)",
            (eid, json.dumps(estimasi), model, prompt_version, _now()))
    conn.commit()
    return {"id": eid, "estimasi": estimasi, "model": model, "prompt_version": prompt_version}

# --- SPPG / Schools ---
def create_sppg(conn, nama, alamat, kapasitas_per_hari):
    sid = "SPPG-" + uuid.uuid4().hex[:6].upper()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO sppg VALUES (%s,%s,%s,%s,%s,%s)",
                    (sid, nama, alamat, kapasitas_per_hari, "terdaftar", _now()))
    conn.commit()
    return sid

def _sppg_row(r) -> dict:
    return {"id": r[0], "nama": r[1], "alamat": r[2],
            "kapasitas_per_hari": r[3], "status": r[4]}

def list_sppg(conn) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute("SELECT id, nama, alamat, kapasitas_per_hari, status FROM sppg ORDER BY nama")
        return [_sppg_row(r) for r in cur.fetchall()]

def get_sppg(conn, sppg_id: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute("SELECT id, nama, alamat, kapasitas_per_hari, status FROM sppg WHERE id=%s", (sppg_id,))
        r = cur.fetchone()
        return _sppg_row(r) if r else None

def update_sppg(conn, sppg_id: str, **fields) -> dict | None:
    allowed = {"nama", "alamat", "kapasitas_per_hari"}
    sets, vals = [], []
    for k, v in fields.items():
        if k not in allowed or v is None:
            continue
        sets.append(f"{k}=%s")
        vals.append(v)
    if not sets:
        return get_sppg(conn, sppg_id)
    if "kapasitas_per_hari" in fields and fields["kapasitas_per_hari"] is not None:
        if int(fields["kapasitas_per_hari"]) < 1:
            raise ValueError("kapasitas_per_hari minimal 1")
    with conn.cursor() as cur:
        cur.execute(f"UPDATE sppg SET {', '.join(sets)} WHERE id=%s", (*vals, sppg_id))
        gone = cur.rowcount == 0
    conn.commit()
    return None if gone else get_sppg(conn, sppg_id)

def delete_sppg(conn, sppg_id: str) -> str:
    """Hapus SPPG. Return 'deleted' | 'not_found' | 'has_schools' | 'has_batches'."""
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM sppg WHERE id=%s", (sppg_id,))
        if not cur.fetchone():
            return "not_found"
        cur.execute("SELECT 1 FROM schools WHERE sppg_id=%s LIMIT 1", (sppg_id,))
        if cur.fetchone():
            return "has_schools"
        cur.execute("SELECT 1 FROM batches WHERE sppg_id=%s LIMIT 1", (sppg_id,))
        if cur.fetchone():
            return "has_batches"
        cur.execute("DELETE FROM sppg WHERE id=%s", (sppg_id,))
    conn.commit()
    return "deleted"

def create_school(conn, nama, sppg_id, kuota_porsi_per_hari):
    sid = "SCH-" + uuid.uuid4().hex[:6].upper()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO schools VALUES (%s,%s,%s,%s,%s,%s)",
                    (sid, nama, sppg_id, kuota_porsi_per_hari, "terdaftar", _now()))
    conn.commit()
    return sid

def list_school_ids(conn) -> list[str]:
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM schools")
        return [r[0] for r in cur.fetchall()]

def list_schools(conn, sppg_id: str | None = None, q: str | None = None, limit: int = 50) -> list[dict]:
    """Daftar sekolah, filter opsional sppg_id + cari nama/id (q).

    q = substring case-insensitive pada id/nama (ILIKE %q%), untuk picker
    sekolah tanpa ketik ID (P0 #2). limit dibatasi agar daftar HP tetap ringan.
    """
    like = f"%{(q or '').strip()}%"
    with conn.cursor() as cur:
        if sppg_id and q and q.strip():
            cur.execute("SELECT id, nama, sppg_id, kuota_porsi_per_hari, status FROM schools "
                        "WHERE sppg_id=%s AND (id ILIKE %s OR nama ILIKE %s) ORDER BY nama LIMIT %s",
                        (sppg_id, like, like, limit))
        elif sppg_id:
            cur.execute("SELECT id, nama, sppg_id, kuota_porsi_per_hari, status FROM schools "
                        "WHERE sppg_id=%s ORDER BY nama", (sppg_id,))
        elif q and q.strip():
            cur.execute("SELECT id, nama, sppg_id, kuota_porsi_per_hari, status FROM schools "
                        "WHERE id ILIKE %s OR nama ILIKE %s ORDER BY nama LIMIT %s",
                        (like, like, limit))
        else:
            cur.execute("SELECT id, nama, sppg_id, kuota_porsi_per_hari, status FROM schools ORDER BY nama")
        return [{"id": r[0], "nama": r[1], "sppg_id": r[2],
                 "kuota_porsi_per_hari": r[3], "status": r[4]} for r in cur.fetchall()]

def get_school(conn, school_id: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute("SELECT id, nama, sppg_id, kuota_porsi_per_hari, status FROM schools WHERE id=%s", (school_id,))
        r = cur.fetchone()
        if not r:
            return None
        return {"id": r[0], "nama": r[1], "sppg_id": r[2],
                "kuota_porsi_per_hari": r[3], "status": r[4]}

def update_school(conn, school_id: str, **fields) -> dict | None:
    allowed = {"nama", "sppg_id", "kuota_porsi_per_hari"}
    sets, vals = [], []
    for k, v in fields.items():
        if k not in allowed or v is None:
            continue
        sets.append(f"{k}=%s")
        vals.append(v)
    if not sets:
        return get_school(conn, school_id)
    if "kuota_porsi_per_hari" in fields and fields["kuota_porsi_per_hari"] is not None:
        if int(fields["kuota_porsi_per_hari"]) < 1:
            raise ValueError("kuota_porsi_per_hari minimal 1")
    with conn.cursor() as cur:
        cur.execute(f"UPDATE schools SET {', '.join(sets)} WHERE id=%s", (*vals, school_id))
        gone = cur.rowcount == 0
    conn.commit()
    return None if gone else get_school(conn, school_id)

def delete_school(conn, school_id: str) -> str:
    """Hapus sekolah. Return 'deleted' | 'not_found' | 'has_batches'."""
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM schools WHERE id=%s", (school_id,))
        if not cur.fetchone():
            return "not_found"
        cur.execute("SELECT 1 FROM batches WHERE school_id=%s LIMIT 1", (school_id,))
        if cur.fetchone():
            return "has_batches"
        cur.execute("DELETE FROM schools WHERE id=%s", (school_id,))
    conn.commit()
    return "deleted"


def delete_batch(conn, batch_id: str) -> str:
    """Hapus batch + data anak yang menunjuk batch_id (tidak ada FK DB).

    Dipakai untuk membersihkan batch yatim/salah seed (mis. school_id hantu).
    Return 'deleted' | 'not_found'.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM batches WHERE batch_id=%s", (batch_id,))
        if not cur.fetchone():
            return "not_found"
        # Anak yang menunjuk batch_id (tanpa FK, bersihkan manual).
        # Daftar tabel dari information_schema (milik DB sendiri, bukan input
        # user) — identifier dikutip ganda, nilai tetap parameter %s.
        cur.execute("""SELECT table_name FROM information_schema.columns
                       WHERE table_schema='public' AND column_name='batch_id'""")
        for (tbl,) in cur.fetchall():
            if tbl == "batches":
                continue
            cur.execute(f'DELETE FROM "{tbl}" WHERE batch_id=%s', (batch_id,))
        cur.execute("DELETE FROM batches WHERE batch_id=%s", (batch_id,))
    conn.commit()
    return "deleted"

# --- Target kuota + diet per sekolah (F13/F24, agregat P4 tanpa nama) ---
DIET_ALERGI_KEYS = ("kacang", "susu_sapi", "telur", "gluten", "seafood", "kedelai")

def _diet_row(r) -> dict:
    alergi = r[5] if isinstance(r[5], dict) else (json.loads(r[5] or "{}") if r[5] else {})
    diet_lain = r[6] if isinstance(r[6], dict) else (json.loads(r[6] or "{}") if r[6] else {})
    return {"school_id": r[0], "total_siswa": r[1], "target_porsi_harian": r[2],
            "halal_saja": bool(r[3]), "jumlah_non_halal": r[4],
            "vegetarian": r[7] if len(r) > 7 else 0,
            "alergi": alergi, "diet_lain": diet_lain,
            "catatan": r[8] if len(r) > 8 else "",
            "updated_at": r[9] if len(r) > 9 else r[7] if len(r) > 7 else None}

def _validate_diet_targets(school: dict | None, total_siswa: int, target_porsi: int,
                           halal_saja: bool, jumlah_non_halal: int,
                           alergi: dict, catatan: str) -> None:
    if school and target_porsi > int(school.get("kuota_porsi_per_hari") or 0):
        raise ValueError("target_porsi_harian melebihi kuota_porsi_per_hari")
    if halal_saja and jumlah_non_halal != 0:
        raise ValueError("halal_saja=true maka jumlah_non_halal harus 0")
    if not halal_saja and jumlah_non_halal > total_siswa:
        raise ValueError("jumlah_non_halal melebihi total_siswa")
    for k, v in (alergi or {}).items():
        if k not in DIET_ALERGI_KEYS:
            raise ValueError(f"alergi tidak dikenal: {k}")
        if int(v) < 0 or int(v) > total_siswa:
            raise ValueError(f"alergi {k} di luar 0..total_siswa")
    if not halal_saja and not (catatan or "").strip():
        raise ValueError("catatan wajib bila halal_saja=false")

def get_school_targets(conn, school_id: str) -> dict | None:
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT school_id, total_siswa, target_porsi_harian, halal_saja, "
                        "jumlah_non_halal, alergi, diet_lain, vegetarian, catatan, updated_at "
                        "FROM school_diet_targets WHERE school_id=%s", (school_id,))
        except Exception:
            conn.rollback()
            return None
        r = cur.fetchone()
        return _diet_row(r) if r else None

def put_school_targets(conn, school_id: str, *, total_siswa: int, target_porsi_harian: int,
                       halal_saja: bool = True, jumlah_non_halal: int = 0,
                       vegetarian: int = 0, alergi: dict | None = None,
                       diet_lain: dict | None = None, catatan: str = "") -> dict:
    school = get_school(conn, school_id)
    if school is None:
        raise KeyError("not_found")
    alergi = dict(alergi or {})
    diet_lain = dict(diet_lain or {})
    _validate_diet_targets(school, int(total_siswa), int(target_porsi_harian),
                           bool(halal_saja), int(jumlah_non_halal), alergi, catatan or "")
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO school_diet_targets(school_id, total_siswa, target_porsi_harian, halal_saja, "
            "jumlah_non_halal, alergi, diet_lain, vegetarian, catatan, updated_at) "
            "VALUES (%s,%s,%s,%s,%s,%s::jsonb,%s::jsonb,%s,%s,%s) "
            "ON CONFLICT (school_id) DO UPDATE SET total_siswa=EXCLUDED.total_siswa, "
            "target_porsi_harian=EXCLUDED.target_porsi_harian, halal_saja=EXCLUDED.halal_saja, "
            "jumlah_non_halal=EXCLUDED.jumlah_non_halal, alergi=EXCLUDED.alergi, "
            "diet_lain=EXCLUDED.diet_lain, vegetarian=EXCLUDED.vegetarian, "
            "catatan=EXCLUDED.catatan, updated_at=EXCLUDED.updated_at",
            (school_id, int(total_siswa), int(target_porsi_harian), bool(halal_saja),
             int(jumlah_non_halal), json.dumps(alergi, ensure_ascii=False),
             json.dumps(diet_lain, ensure_ascii=False), int(vegetarian), catatan or "", _now()))
    conn.commit()
    return get_school_targets(conn, school_id)

def get_school_diet_summary(conn, school_id: str) -> dict | None:
    school = get_school(conn, school_id)
    if school is None:
        return None
    targets = get_school_targets(conn, school_id)
    pantangan: dict[str, int] = {}
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT kategori, COUNT(*) FROM pantangan WHERE school_id=%s GROUP BY kategori", (school_id,))
            for k, n in cur.fetchall():
                pantangan[str(k)] = int(n)
    except Exception:
        try:
            conn.rollback()
        except Exception:
            pass
        pantangan = {}
    selisih, warnings = {}, []
    if targets:
        for k, v in (targets.get("alergi") or {}).items():
            s = int(v or 0) - int(pantangan.get(k, 0))
            selisih[k] = s
            if s > 0:
                warnings.append(f"pantangan {k} tercatat {pantangan.get(k, 0)} < target {v} — cek input F24")
    gate = "needs_review" if warnings or targets is None else "auto"
    return {"school_id": school_id, "targets": targets, "pantangan_tercatat": pantangan,
            "selisih_vs_target": selisih, "warning": warnings, "gate": gate}

# --- F14/F15/F19/F21: rute, jadwal, evaluasi supplier, pembayaran ---
def upsert_route(conn, sppg_id, supplier, sekolah_ids, suppliers=None):
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO routes(sppg_id, supplier, sekolah_ids, suppliers, updated_at) VALUES (%s,%s,%s,%s,%s) "
            "ON CONFLICT (sppg_id) DO UPDATE SET supplier=EXCLUDED.supplier, "
            "sekolah_ids=EXCLUDED.sekolah_ids, suppliers=EXCLUDED.suppliers, updated_at=EXCLUDED.updated_at",
            (sppg_id, supplier, json.dumps(sekolah_ids), json.dumps(suppliers or []), _now()))
    conn.commit()
    return {"sppg_id": sppg_id, "supplier": supplier, "sekolah_ids": sekolah_ids,
            "suppliers": suppliers or []}


def get_route(conn, sppg_id):
    with conn.cursor() as cur:
        cur.execute("SELECT sppg_id, supplier, sekolah_ids, suppliers FROM routes WHERE sppg_id=%s", (sppg_id,))
        r = cur.fetchone()
    if not r:
        return None
    return {"sppg_id": r[0], "supplier": r[1],
            "sekolah_ids": r[2] if isinstance(r[2], list) else json.loads(r[2]),
            "suppliers": (r[3] if isinstance(r[3], list) else json.loads(r[3] or "[]"))}


def upsert_location(conn, kind, ref_id, lat, lon, jam_makan=None):
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO locations(kind, ref_id, lat, lon, jam_makan, updated_at) VALUES (%s,%s,%s,%s,%s,%s) "
            "ON CONFLICT (kind, ref_id) DO UPDATE SET lat=EXCLUDED.lat, lon=EXCLUDED.lon, "
            "jam_makan=EXCLUDED.jam_makan, updated_at=EXCLUDED.updated_at",
            (kind, ref_id, lat, lon, jam_makan, _now()))
    conn.commit()
    return {"kind": kind, "id": ref_id, "lat": lat, "lon": lon, "jam_makan": jam_makan}


def get_locations(conn, kind, ref_ids=None):
    with conn.cursor() as cur:
        if ref_ids is None:
            cur.execute("SELECT ref_id, lat, lon, jam_makan FROM locations WHERE kind=%s ORDER BY ref_id", (kind,))
        else:
            cur.execute("SELECT ref_id, lat, lon, jam_makan FROM locations WHERE kind=%s AND ref_id = ANY(%s)",
                        (kind, list(ref_ids)))
        rows = cur.fetchall()
    return {r[0]: {"lat": r[1], "lon": r[2], "jam_makan": r[3]} for r in rows}


def batches_for_route(conn, sppg_id, tanggal, status):
    with conn.cursor() as cur:
        cur.execute("SELECT batch_id, school_id, porsi, jumlah_diterima FROM batches "
                    "WHERE sppg_id=%s AND tanggal=%s AND status=%s ORDER BY school_id",
                    (sppg_id, tanggal, status))
        return [{"batch_id": r[0], "school_id": r[1], "porsi": r[2], "jumlah_diterima": r[3]}
                for r in cur.fetchall()]


def save_route_plan(conn, sppg_id, tanggal, mode, plan):
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO route_plans(sppg_id, tanggal, mode, plan, created_at) VALUES (%s,%s,%s,%s,%s) "
            "ON CONFLICT (sppg_id, tanggal, mode) DO UPDATE SET plan=EXCLUDED.plan, created_at=EXCLUDED.created_at",
            (sppg_id, tanggal, mode, json.dumps(plan), _now()))
        append_audit(conn, f"route:{sppg_id}:{tanggal}:{mode}", "route_plan_saved")
    conn.commit()


def get_route_plan(conn, sppg_id, tanggal, mode):
    with conn.cursor() as cur:
        cur.execute("SELECT plan FROM route_plans WHERE sppg_id=%s AND tanggal=%s AND mode=%s",
                    (sppg_id, tanggal, mode))
        r = cur.fetchone()
    if not r:
        return None
    return r[0] if isinstance(r[0], dict) else json.loads(r[0])


def upsert_schedule(conn, sppg_id, tanggal, menu, porsi):
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO schedules(sppg_id, tanggal, menu, porsi, updated_at) VALUES (%s,%s,%s,%s,%s) "
            "ON CONFLICT (sppg_id, tanggal) DO UPDATE SET menu=EXCLUDED.menu, "
            "porsi=EXCLUDED.porsi, updated_at=EXCLUDED.updated_at",
            (sppg_id, tanggal, menu, porsi, _now()))
    conn.commit()
    return {"sppg_id": sppg_id, "tanggal": tanggal, "menu": menu, "porsi": porsi}


def list_schedules(conn, sppg_id, date_from, date_to):
    with conn.cursor() as cur:
        cur.execute("SELECT sppg_id, tanggal, menu, porsi FROM schedules "
                    "WHERE sppg_id=%s AND tanggal>=%s AND tanggal<=%s ORDER BY tanggal",
                    (sppg_id, date_from, date_to))
        rows = cur.fetchall()
    return [{"sppg_id": r[0], "tanggal": r[1], "menu": r[2], "porsi": r[3]} for r in rows]


def get_supplier(conn, supplier_id: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute("SELECT supplier_id, nama, sppg_id, kontak, aktif FROM suppliers WHERE supplier_id=%s",
                    (supplier_id,))
        r = cur.fetchone()
    if not r:
        return None
    return {"supplier_id": r[0], "nama": r[1], "sppg_id": r[2], "kontak": r[3], "aktif": bool(r[4])}

def ensure_supplier(conn, supplier_id: str, nama: str = "", sppg_id: str | None = None) -> dict:
    """Daftarkan pemasok bila belum ada (idempoten, tidak menimpa nama lama).

    Dipakai POST /v1/suppliers/{id}/evals: eval pertama untuk nama baru tetap
    boleh, tanpa perlu endpoint pendaftaran terpisah (OQ-11).
    """
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO suppliers(supplier_id, nama, sppg_id) VALUES (%s,%s,%s) "
            "ON CONFLICT (supplier_id) DO NOTHING",
            (supplier_id, (nama or supplier_id).strip() or supplier_id, sppg_id))
    conn.commit()
    return get_supplier(conn, supplier_id) or {}

def add_supplier_eval(conn, supplier_id, hasil, catatan=""):
    eid = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute("INSERT INTO supplier_evals VALUES (%s,%s,%s,%s,%s)",
                    (eid, supplier_id, hasil, catatan, _now()))
    conn.commit()
    return {"id": eid, "supplier_id": supplier_id, "hasil": hasil, "catatan": catatan}


def list_supplier_evals(conn, supplier_id):
    with conn.cursor() as cur:
        cur.execute("SELECT id, supplier_id, hasil, catatan, created_at FROM supplier_evals "
                    "WHERE supplier_id=%s ORDER BY created_at DESC", (supplier_id,))
        rows = cur.fetchall()
    return [{"id": r[0], "supplier_id": r[1], "hasil": r[2], "catatan": r[3], "created_at": r[4]} for r in rows]


def save_cctv_alert(conn, *, camera_id, zone, class_, confidence, bbox_seq, dedup_key, alert=None):
    """Tulis alert YOLO; dedup_key sama -> return None (tidak ganda).

    Kolom `alert` opsional: DB lama sesi paralel tanpa kolom ini -> simpan
    tanpa kolom (tidak 503), teks alert tetap masuk sinyal batch.
    """
    import uuid as _uuid
    aid = _uuid.uuid4().hex
    try:
        with conn.cursor() as cur:
            try:
                cur.execute("INSERT INTO alerts(id,camera_id,zone,class,confidence,bbox_seq,dedup_key,alert,created_at) "
                            "VALUES (%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s)",
                            (aid, camera_id, zone, class_, float(confidence),
                             __import__("json").dumps(bbox_seq), dedup_key, alert, _now()))
            except Exception:
                conn.rollback()
                cur.execute("INSERT INTO alerts(id,camera_id,zone,class,confidence,bbox_seq,dedup_key,created_at) "
                            "VALUES (%s,%s,%s,%s,%s,%s::jsonb,%s,%s)",
                            (aid, camera_id, zone, class_, float(confidence),
                             __import__("json").dumps(bbox_seq), dedup_key, _now()))
        conn.commit()
        return aid
    except Exception:
        conn.rollback()
        return None


def list_cctv_alerts(conn, camera_id=None, limit=50):
    with conn.cursor() as cur:
        if camera_id:
            cur.execute("SELECT id,camera_id,zone,class,confidence,bbox_seq,dedup_key,created_at "
                        "FROM alerts WHERE camera_id=%s ORDER BY created_at DESC LIMIT %s", (camera_id, limit))
        else:
            cur.execute("SELECT id,camera_id,zone,class,confidence,bbox_seq,dedup_key,created_at "
                        "FROM alerts ORDER BY created_at DESC LIMIT %s", (limit,))
        rows = cur.fetchall()
    return [{"eventId": r[0], "cameraId": r[1], "zone": r[2], "type": "person_detected",
             "class": r[3], "confidence": r[4], "bbox_seq": r[5], "dedupeKey": r[6],
             "occurredAt": r[7].isoformat() if r[7] else None,
             "model": "yolov8n-coco", "source": "worker"} for r in rows]


def list_cameras(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT id,dapur_id,name,rtsp_url,hls_url,webrtc_url,zone,enabled FROM cameras ORDER BY id")
        rows = cur.fetchall()
    return [{"id": r[0], "dapur_id": r[1], "name": r[2], "rtsp_url": r[3],
             "hls_url": r[4], "webrtc_url": r[5], "zone": r[6], "enabled": bool(r[7])} for r in rows]


def ensure_camera(conn, camera_id: str, *, dapur_id: str = "SPPG-01",
                  zone: str = "dapur", started_by: str | None = None):
    """Auto-register pasif: siaran (frame/publish) mendaftarkan kameranya
    sendiri. Pemilik pertama menang — baris ada tidak ditimpa. ID tetap
    id kamera (path MediaMTX/FK); tanggal+pemulai di kolom metadata."""
    from app import live as _live
    if not _live.valid_camera_id(camera_id):
        return None
    import datetime as _dt
    now = _dt.datetime.now(_dt.timezone.utc)
    rtsp = f"rtsp://127.0.0.1:18554/{camera_id}"
    hls = f"http://127.0.0.1:19888/{camera_id}/index.m3u8"
    whep = f"http://127.0.0.1:19889/{camera_id}/whep"
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO cameras(id,dapur_id,name,rtsp_url,hls_url,webrtc_url,"
            "zone,enabled,desired_state,runtime_state,created_at,started_by,started_at) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,1,'stopped','stopped',%s,%s,%s) "
            "ON CONFLICT (id) DO NOTHING RETURNING id",
            (camera_id, dapur_id, camera_id, rtsp, hls, whep, zone, now,
             started_by, now))
        row = cur.fetchone()
    conn.commit()
    return row[0] if row else camera_id


def save_cctv_snapshot(conn, *, camera_id, frame_id, captured_at=None):
    """Snapshot terakhir per kamera untuk status live (discovery tanpa ketik ID)."""
    with conn.cursor() as cur:
        cur.execute("INSERT INTO cctv_snapshots(camera_id,frame_id,captured_at) VALUES (%s,%s,%s) "
                    "ON CONFLICT(camera_id) DO UPDATE SET frame_id=EXCLUDED.frame_id, captured_at=EXCLUDED.captured_at",
                    (camera_id, frame_id, captured_at or _now()))
    conn.commit()


def camera_live_status(conn, camera_id, stale_s=90):
    """Status live 1 kamera dari snapshot terakhir: live/usang/belum."""
    with conn.cursor() as cur:
        cur.execute("SELECT frame_id, captured_at FROM cctv_snapshots WHERE camera_id=%s", (camera_id,))
        r = cur.fetchone()
    if not r:
        return {"status": "belum", "frame_id": None, "captured_at": None}
    try:
        import datetime as _dt
        ts = r[1].timestamp() if hasattr(r[1], "timestamp") else 0
        import time as _t
        umur = _t.time() - ts
        st = "live" if umur <= stale_s else "usang"
        return {"status": st, "frame_id": r[0], "captured_at": r[1].isoformat() if r[1] else None, "umur_s": int(umur)}
    except Exception:
        return {"status": "usang", "frame_id": r[0], "captured_at": None}


def save_compliance_video(conn, *, sppg_id, filename, nbytes, duration_s, sink_zone, job_id):
    """Simpan baris video kepatuhan (endpoint /v1/qc/videos)."""
    import uuid as _uuid
    vid = _uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute("INSERT INTO compliance_videos(id,sppg_id,filename,bytes,duration_s,job_id,created_at) "
                    "VALUES (%s,%s,%s,%s,%s,%s,%s)",
                    (vid, sppg_id, filename, int(nbytes), float(duration_s or 0), job_id, _now()))
    conn.commit()
    return vid


def list_compliance_results(conn, video_id):
    """Hasil analisis per video (worker compliance_job menulis ke compliance_results).

    Baca dua skema: hasil JSON (baru) + kolom verdict terpisah (sesi paralel).
    """
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id,hasil,created_at,verdict,confidence,evidence,model FROM compliance_results WHERE video_id=%s ORDER BY created_at DESC LIMIT 20",
                        (video_id,))
            rows = cur.fetchall()
        out = []
        for r in rows:
            h = r[1] if isinstance(r[1], dict) else {}
            if not h and r[3]:
                h = {"verdict": r[3], "confidence": r[4], "evidence": r[5], "model": r[6], "basis": "worker_paralel"}
            out.append({"id": r[0], "hasil": h, "created_at": r[2].isoformat() if r[2] else None})
        return out
    except Exception:
        conn.rollback()
        return []


def list_invoices(conn, limit: int = 50) -> list[dict]:
    """Daftar nota terbaru untuk langkah Invoice (F04): ringkas, tanpa rows."""
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT id, batch_id, supplier_teks, supplier_id, total_rp, basis, status_total, revisi, created_at "
                        "FROM invoices ORDER BY created_at DESC LIMIT %s", (limit,))
        except Exception:
            conn.rollback()
            cur.execute("SELECT id, batch_id, supplier_teks, total_rp, basis, status_total, revisi, created_at "
                        "FROM invoices ORDER BY created_at DESC LIMIT %s", (limit,))
            rows = [r[:3] + (None,) + r[3:] for r in cur.fetchall()]
        else:
            rows = cur.fetchall()
    out = []
    for r in rows:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM invoice_payments WHERE invoice_id=%s", (r[0],))
            paid = cur.fetchone() is not None
        with conn.cursor() as cur:
            cur.execute("SELECT status_bayar, janji_bayar_tanggal, catatan FROM invoice_pengajuan WHERE invoice_id=%s", (r[0],))
            pj = cur.fetchone()
        # Pelunasan ke supplier (terpisah dari "dibayar" instansi): dipakai
        # pratinjau Bayar supplier di owner agar nota lunas tidak muncul lagi.
        try:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 FROM supplier_payments WHERE invoice_id=%s", (r[0],))
                supplier_lunas = cur.fetchone() is not None
        except Exception:
            conn.rollback()
            supplier_lunas = False
        out.append({"id": r[0], "batch_id": r[1], "supplier_teks": r[2], "supplier_id": r[3], "total_rp": r[4],
                    "basis": r[5], "status_total": r[6], "revisi": r[7],
                    "created_at": r[8].isoformat() if r[8] else None, "dibayar": paid,
                    "supplier_lunas": supplier_lunas,
                    "status_bayar": (pj[0] if pj else ("dibayar" if paid else "diajukan")),
                    "janji_bayar_tanggal": pj[1] if pj else None,
                    "catatan": pj[2] if pj else None})
    return out


def get_invoice(conn, invoice_id: str) -> dict | None:
    """Detail 1 nota: header + rows + status bayar (untuk drawer + cetak)."""
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT id, batch_id, photo_uri, rows, total_rp, basis, supplier_teks, supplier_id, "
                        "total_diketahui, status_total, revisi, created_at FROM invoices WHERE id=%s", (invoice_id,))
        except Exception:
            conn.rollback()
            cur.execute("SELECT id, batch_id, photo_uri, rows, total_rp, basis, supplier_teks, "
                        "total_diketahui, status_total, revisi, created_at FROM invoices WHERE id=%s", (invoice_id,))
            r0 = cur.fetchone()
            r = r0[:7] + (None,) + r0[7:] if r0 else None
        else:
            r = cur.fetchone()
    if not r:
        return None
    import json as _json
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM invoice_payments WHERE invoice_id=%s", (invoice_id,))
        paid = cur.fetchone() is not None
    with conn.cursor() as cur:
        cur.execute("SELECT status_bayar, janji_bayar_tanggal, catatan FROM invoice_pengajuan WHERE invoice_id=%s", (invoice_id,))
        pj = cur.fetchone()
    return {"id": r[0], "batch_id": r[1], "photo_uri": r[2],
            "rows": r[3] if isinstance(r[3], list) else _json.loads(r[3] or "[]"),
            "total_rp": r[4], "basis": r[5], "supplier_teks": r[6], "supplier_id": r[7],
            "total_diketahui": r[8], "status_total": r[9], "revisi": r[10],
            "created_at": r[11].isoformat() if r[11] else None, "dibayar": paid,
            "status_bayar": (pj[0] if pj else ("dibayar" if paid else "diajukan")),
            "janji_bayar_tanggal": pj[1] if pj else None,
            "catatan": pj[2] if pj else None}


def pay_invoice(conn, invoice_id: str) -> dict | None:
    """Tandai nota lunas (F21). None bila nota tidak ada -> handler memetakan 404.

    Idempoten: bayar ulang memperbarui paid_at, tidak menggandakan baris.
    """
    now = _now()
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM invoices WHERE id=%s", (invoice_id,))
        if cur.fetchone() is None:
            return None
        cur.execute(
            "INSERT INTO invoice_payments(invoice_id, status, paid_at, created_at) "
            "VALUES (%s,'lunas',%s,%s) ON CONFLICT(invoice_id) DO UPDATE "
            "SET status='lunas', paid_at=EXCLUDED.paid_at",
            (invoice_id, now, now))
    conn.commit()
    append_audit(conn, invoice_id, "paid")
    conn.commit()
    return {"invoice_id": invoice_id, "status": "lunas"}

def save_pengajuan(conn, invoice_id: str, status_bayar: str, janji_bayar_tanggal: str | None = None, catatan: str | None = None) -> dict:
    """Simpan status pengajuan pemerintah: diajukan/dibayar/janji_bayar + tanggal janji."""
    if status_bayar not in ("diajukan", "dibayar", "janji_bayar"):
        raise ValueError("status_bayar tidak dikenal")
    if status_bayar == "janji_bayar" and not (janji_bayar_tanggal or "").strip():
        raise ValueError("janji_bayar wajib ada tanggal")
    now = _now()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO invoice_pengajuan(invoice_id, status_bayar, janji_bayar_tanggal, catatan, diajukan_at, updated_at) "
                    "VALUES (%s,%s,%s,%s,%s,%s) "
                    "ON CONFLICT(invoice_id) DO UPDATE SET status_bayar=EXCLUDED.status_bayar, "
                    "janji_bayar_tanggal=EXCLUDED.janji_bayar_tanggal, catatan=EXCLUDED.catatan, updated_at=EXCLUDED.updated_at",
                    (invoice_id, status_bayar, (janji_bayar_tanggal or None), (catatan or None), now, now))
    if status_bayar == "dibayar":
        pay_invoice(conn, invoice_id)  # sinkron: status instansi dibayar = lunas internal
    conn.commit()
    append_audit(conn, invoice_id, f"pengajuan:{status_bayar}")
    conn.commit()
    return {"invoice_id": invoice_id, "status_bayar": status_bayar,
            "janji_bayar_tanggal": janji_bayar_tanggal or None, "catatan": catatan or None}


# --- Trace supplier Fase 1: tambah supplier + ikat invoice + bayar supplier + susut ---
def create_supplier(conn, supplier_id: str, nama: str, kontak: str = "", sppg_id: str | None = None) -> dict:
    """Daftarkan pemasok (idempoten bila id sama + nama sama; nama beda -> 409 di handler)."""
    with conn.cursor() as cur:
        cur.execute("SELECT supplier_id, nama FROM suppliers WHERE supplier_id=%s", (supplier_id,))
        r = cur.fetchone()
        if r:
            if (r[1] or "") != (nama or ""):
                raise ValueError("supplier_nama_beda")
            return get_supplier(conn, supplier_id) or {}
        cur.execute("INSERT INTO suppliers(supplier_id, nama, sppg_id, kontak) VALUES (%s,%s,%s,%s)",
                    (supplier_id, nama, sppg_id, kontak or ""))
    conn.commit()
    append_audit(conn, supplier_id, "supplier_created")
    conn.commit()
    return get_supplier(conn, supplier_id) or {}


def list_suppliers(conn) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute("SELECT supplier_id, nama, sppg_id, kontak, aktif FROM suppliers ORDER BY nama")
        rows = cur.fetchall()
    return [{"supplier_id": r[0], "nama": r[1], "sppg_id": r[2], "kontak": r[3], "aktif": bool(r[4])} for r in rows]


def set_invoice_supplier(conn, invoice_id: str, supplier_id: str) -> dict | None:
    """Ikat 1 nota ke 1 supplier. None bila nota/supplier tak ada -> handler 404."""
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM invoices WHERE id=%s", (invoice_id,))
        if cur.fetchone() is None:
            return None
        cur.execute("SELECT 1 FROM suppliers WHERE supplier_id=%s", (supplier_id,))
        if cur.fetchone() is None:
            return "supplier_not_found"
        cur.execute("UPDATE invoices SET supplier_id=%s WHERE id=%s", (supplier_id, invoice_id))
    conn.commit()
    append_audit(conn, invoice_id, f"supplier:{supplier_id}")
    conn.commit()
    return {"invoice_id": invoice_id, "supplier_id": supplier_id}


def pay_supplier(conn, invoice_id: str, metode: str = "transfer") -> dict | None:
    """Bayar supplier untuk 1 nota. Idempoten (ON CONFLICT update paid_at).

    Prasyarat: nota sudah diikat ke supplier (supplier_id NOT NULL).
    None bila nota tidak ada.
    """
    with conn.cursor() as cur:
        cur.execute("SELECT supplier_id, total_rp FROM invoices WHERE id=%s", (invoice_id,))
        r = cur.fetchone()
        if r is None:
            return None
        if not r[0]:
            raise ValueError("supplier_required")
        now = _now()
        cur.execute("INSERT INTO supplier_payments(invoice_id, supplier_id, total_rp, metode, status, paid_at, created_at) "
                    "VALUES (%s,%s,%s,%s,'lunas',%s,%s) ON CONFLICT(invoice_id) DO UPDATE "
                    "SET paid_at=EXCLUDED.paid_at, metode=EXCLUDED.metode",
                    (invoice_id, r[0], int(r[1] or 0), metode or "transfer", now, now))
    conn.commit()
    append_audit(conn, invoice_id, "supplier_paid")
    conn.commit()
    return {"invoice_id": invoice_id, "supplier_id": r[0], "status": "lunas"}


def add_susut(conn, supplier_id: str, bahan_kode: str, satuan: str,
              terima: float, pakai: float, sisa_opname: float,
              invoice_id: str | None = None) -> dict | None:
    """Catat susut = terima − pakai − sisa_opname (CHECK di DB). None bila supplier tak ada."""
    if get_supplier(conn, supplier_id) is None:
        return None
    sid = uuid.uuid4().hex
    susut = round(float(terima) - float(pakai) - float(sisa_opname), 2)
    with conn.cursor() as cur:
        cur.execute("INSERT INTO bahan_susut(id, supplier_id, bahan_kode, satuan, terima, pakai, sisa_opname, susut, invoice_id, created_at) "
                    "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                    (sid, supplier_id, bahan_kode, satuan, float(terima), float(pakai),
                     float(sisa_opname), susut, invoice_id, _now()))
    conn.commit()
    return {"id": sid, "supplier_id": supplier_id, "bahan_kode": bahan_kode,
            "satuan": satuan, "susut": susut}


def list_susut(conn, supplier_id: str, bahan_kode: str | None = None) -> list[dict] | None:
    if get_supplier(conn, supplier_id) is None:
        return None
    with conn.cursor() as cur:
        if bahan_kode:
            cur.execute("SELECT bahan_kode, satuan, terima, pakai, sisa_opname, susut, invoice_id, created_at "
                        "FROM bahan_susut WHERE supplier_id=%s AND bahan_kode=%s ORDER BY created_at DESC",
                        (supplier_id, bahan_kode))
        else:
            cur.execute("SELECT bahan_kode, satuan, terima, pakai, sisa_opname, susut, invoice_id, created_at "
                        "FROM bahan_susut WHERE supplier_id=%s ORDER BY created_at DESC", (supplier_id,))
        rows = cur.fetchall()
    return [{"bahan_kode": r[0], "satuan": r[1], "terima": float(r[2]), "pakai": float(r[3]),
             "sisa_opname": float(r[4]), "susut": float(r[5]), "invoice_id": r[6],
             "created_at": r[7].isoformat() if r[7] else None} for r in rows]


# --- Pantangan (P4) ---
def create_pantangan(conn, siswa_ref, kategori):
    pid = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute("INSERT INTO pantangan VALUES (%s,%s,%s,%s)", (pid, siswa_ref, kategori, _now()))
    conn.commit()
    return pid

# --- Siswa per sekolah (2026-12-02, adaptasi pola registrasi face-attend-repos).
# P4: identitas = siswa_ref pseudonim; TANPA nama asli. Foto wajah TIDAK disimpan
# (hanya face_enrolled + enroll_status + evidence sha256 di luar tabel ini).
SISWA_REF_RE = r"^[A-Z0-9]{4,6}$"

def _siswa_row(r) -> dict:
    return {"siswa_ref": r[0], "school_id": r[1], "nama_samaran": r[2], "kelas": r[3],
            "alergi": r[4], "pola_makan": r[5], "kontak_ortu": r[6],
            "face_enrolled": bool(r[7]), "enroll_status": r[8],
            "consent_ortu": bool(r[9])}

def create_siswa(conn, *, siswa_ref: str, school_id: str, nama_samaran: str = "",
                 kelas: str = "", alergi: str = "", pola_makan: str = "halal",
                 kontak_ortu: str | None = None) -> dict:
    import re as _re
    ref = (siswa_ref or "").upper()
    if not _re.match(SISWA_REF_RE, ref):
        raise ValueError("siswa_ref harus 4-6 huruf/angka (pseudonim, tanpa nama asli)")
    if get_school(conn, school_id) is None:
        raise KeyError("school_not_found")
    with conn.cursor() as cur:
        cur.execute("INSERT INTO siswa(siswa_ref, school_id, nama_samaran, kelas, alergi, "
                    "pola_makan, kontak_ortu, created_at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s) "
                    "ON CONFLICT (siswa_ref) DO NOTHING",
                    (ref, school_id, nama_samaran or "", kelas or "", alergi or "",
                     pola_makan or "halal", kontak_ortu, _now()))
    conn.commit()
    row = get_siswa(conn, ref)
    if row is None:
        raise ValueError("siswa_ref sudah terdaftar di sekolah lain")
    if row["school_id"] != school_id:
        raise ValueError("siswa_ref sudah terdaftar di sekolah lain")
    return row

def get_siswa(conn, siswa_ref: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute("SELECT siswa_ref, school_id, nama_samaran, kelas, alergi, pola_makan, "
                    "kontak_ortu, face_enrolled, enroll_status, consent_ortu "
                    "FROM siswa WHERE siswa_ref=%s", ((siswa_ref or "").upper(),))
        r = cur.fetchone()
        return _siswa_row(r) if r else None

def list_siswa(conn, school_id: str, *, limit: int = 200, offset: int = 0) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute("SELECT siswa_ref, school_id, nama_samaran, kelas, alergi, pola_makan, "
                    "kontak_ortu, face_enrolled, enroll_status, consent_ortu FROM siswa "
                    "WHERE school_id=%s ORDER BY siswa_ref LIMIT %s OFFSET %s",
                    (school_id, min(500, max(1, limit)), max(0, offset)))
        return [_siswa_row(r) for r in cur.fetchall()]

def count_siswa(conn, school_id: str) -> int:
    with conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM siswa WHERE school_id=%s", (school_id,))
        return int(cur.fetchone()[0] or 0)

def set_siswa_face_enroll(conn, siswa_ref: str, *, enrolled: bool, status: str = "terdaftar",
                          consent_ortu: bool = True) -> dict | None:
    """Tandai hasil enroll wajah (advisory): foto TIDAK disimpan, hanya status.
    Syarat ADR-0008 (DPIA + consent) dicatat via consent_ortu; tanpa consent
    maka enrolled wajib False (fail-closed)."""
    if enrolled and not consent_ortu:
        raise ValueError("consent_ortu wajib sebelum face_enrolled=true (ADR-0008)")
    with conn.cursor() as cur:
        cur.execute("UPDATE siswa SET face_enrolled=%s, enroll_status=%s, consent_ortu=%s "
                    "WHERE siswa_ref=%s", (bool(enrolled), status, bool(consent_ortu),
                                           (siswa_ref or "").upper()))
        gone = cur.rowcount == 0
    conn.commit()
    return None if gone else get_siswa(conn, siswa_ref)

# --- Live F11: retensi frame (FR-6) ---
def purge_live_frames(conn, days: int = 30, now=None, delete_file=None) -> int:
    """Hapus frame lebih tua dari `days` hari: baris + berkas + audit (FR-6).

    Idempoten: run kedua menambah 0 baris audit bila tidak ada baris baru.
    Gagal hapus berkas -> baris tetap ada, kegagalan tercatat di audit
    (payload frame_purge_failed). `now` = datetime tz-aware opsional untuk
    test (jam disuntik, tanpa sleep).
    """
    import os as _os

    with conn.cursor() as cur:
        if now is not None:
            cur.execute(
                "SELECT id FROM live_frames WHERE received_at < %s - (%s || ' days')::interval",
                (now, str(days)))
        else:
            cur.execute(
                "SELECT id FROM live_frames WHERE received_at < now() - (%s || ' days')::interval",
                (str(days),))
        ids = [r[0] for r in cur.fetchall()]
    for fid in ids:
        deleted = True
        if delete_file is not None:
            try:
                delete_file(fid)
            except Exception:
                deleted = False
                append_audit(conn, fid, "frame_purge_failed")
        else:
            try:
                from app.live import storage_path

                _os.remove(storage_path(fid))
            except FileNotFoundError:
                pass
            except Exception:
                deleted = False
                append_audit(conn, fid, "frame_purge_failed")
        if deleted:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM live_frames WHERE id = %s", (fid,))
            append_audit(conn, fid, "frame_purged")
    conn.commit()
    return sum(1 for fid in ids if _row_gone(conn, fid))


def _row_gone(conn, fid) -> bool:
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM live_frames WHERE id = %s", (fid,))
        return cur.fetchone() is None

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

# --- Dapur 3D: status zona nyata (Q-k3d-1) ---
# Tanpa tabel baru: baca batches + waste + qc_records + coldchain_readings + signals
# yang sudah ada. Tanpa evidence (P4) -> gate "needs_review", bukan klaim final.
ZONE_IDS = ("terima", "simpan", "prep", "masak", "plating", "kirim")

def _waste_tone(total_persen: float | None) -> str:
    if total_persen is None:
        return "none"
    if total_persen >= 80:
        return "alert"
    if total_persen >= 50:
        return "warn"
    return "ok"

def _verdict_tone(verdict: str | None) -> str:
    if verdict is None:
        return "none"
    if verdict == "PASS":
        return "ok"
    if verdict == "WARN":
        return "warn"
    if verdict in ("FAIL", "retake"):
        return "alert"
    return "none"

def zone_status(conn, batch_id: str | None = None) -> dict:
    """Status nyata per zona dapur untuk satu batch (atau batch terbaru).

    Mapping (tanpa data = "none", bukan ditentukan):
      terima    <- batches.status: diterima/dihitung/dibalikkan => ok; dikirim => none
      simpan    <- coldchain_readings terakhir: pelanggaran => alert, suhu salah
                   dingin (8-40C) => warn, else none
      prep/masak/plating <- signals urgentitas (dari sinyal batch ini saja):
                   ada high/critical => alert; medium/urgent => warn; low => ok;
                   tidak ada sinyal => none
      kirim     <- batches.status dikirim=>warn (belum diterima); diterima/dihitung=>ok;
                   dibalikkan=>alert; tidak_diterima=>alert
        plus qc_records.verdict terbaru untuk prep/masak/plating:
                   PASS=>ok, WARN=>warn, FAIL/retake=>alert
    Setiap zona membawa evidence (sumber tabel + nilai), confidence=1.0 untuk
    aturan deterministik (bukan AI), dan gate "ok"|"needs_review"|"simulasi".
    """
    batch = None
    if batch_id:
        batch = get_batch(conn, batch_id)
    if batch is None:
        with conn.cursor() as cur:
            cur.execute("SELECT * FROM batches ORDER BY created_at DESC LIMIT 1")
            batch = cur.fetchone()
    zones: dict = {z: {"tone": "none", "evidence": [], "confidence": 1.0,
                        "gate": "simulasi", "text": None} for z in ZONE_IDS}
    if batch is None:
        return {"batch_id": None, "zones": zones, "mode": "simulasi",
                "note": "Belum ada batch; semua zona tanpa data."}
    bid, status, updated_at = batch[0], batch[5], batch[9]
    # --- terima + kirim dari batches.status ---
    if status in ("diterima", "dihitung", "dibalikkan"):
        zones["terima"].update(tone="ok", gate="ok",
                               evidence=[f"batches.status={status}"],
                               text=f"Batch diterima ({status}).")
    elif status == "tidak_diterima":
        zones["terima"].update(tone="alert", gate="needs_review",
                               evidence=[f"batches.status={status}"],
                               text="Batch tidak diterima; tindak lanjut diperlukan.")
    else:  # dikirim
        zones["terima"].update(tone="none", gate="simulasi",
                               evidence=[f"batches.status={status}"],
                               text="Batch masih dikirim; belum ada bukti penerimaan.")
    if status in ("dikirim",):
        zones["kirim"].update(tone="warn", gate="needs_review",
                              evidence=[f"batches.status={status}"],
                              text="Batch dalam pengiriman; belum tiba di sekolah.")
    elif status in ("diterima", "dihitung"):
        zones["kirim"].update(tone="ok", gate="ok",
                              evidence=[f"batches.status={status}"],
                              text=f"Batch tiba ({status}); pengiriman selesai.")
    elif status == "dibalikkan":
        zones["kirim"].update(tone="alert", gate="needs_review",
                              evidence=[f"batches.status={status}"],
                              text="Batch dibalikkan; periksa sisa dan rantai dingin.")
    else:
        zones["kirim"].update(tone="alert", gate="needs_review",
                              evidence=[f"batches.status={status}"],
                              text=f"Status batch tidak dikenal: {status}.")
    # --- simpan dari coldchain_readings terakhir ---
    with conn.cursor() as cur:
        cur.execute("SELECT suhu_c, pelanggaran, ts FROM coldchain_readings WHERE batch_id=%s ORDER BY ts DESC LIMIT 1", (bid,))
        reading = cur.fetchone()
    if reading:
        suhu, viol, ts = reading[0], int(reading[1]), reading[2]
        if viol:
            zones["simpan"].update(tone="alert", gate="needs_review",
                                   evidence=[f"coldchain_readings.suhu_c={suhu} C", f"ts={ts}"],
                                   text=f"Suhu {suhu} C melanggar ambang (pelanggaran).")
        elif 8.0 <= suhu <= 40.0:
            zones["simpan"].update(tone="warn", gate="needs_review",
                                   evidence=[f"coldchain_readings.suhu_c={suhu} C (rentang 8-40 C)"],
                                   text=f"Suhu {suhu} C di rentang waspada (8-40 C).")
        else:
            zones["simpan"].update(tone="ok", gate="ok",
                                   evidence=[f"coldchain_readings.suhu_c={suhu} C"],
                                   text=f"Suhu {suhu} C sesuai ambang.")
    # --- prep/masak/plating dari signals batch ini + qc_records terbaru ---
    with conn.cursor() as cur:
        cur.execute("SELECT urgency, COUNT(*) FROM signals WHERE batch_id=%s GROUP BY urgency", (bid,))
        by_urgency = {r[0]: r[1] for r in cur.fetchall()}
    sig_tone = "none"
    if any(by_urgency.get(u, 0) > 0 for u in ("high", "critical")):
        sig_tone = "alert"
    elif any(by_urgency.get(u, 0) > 0 for u in ("medium", "urgent")):
        sig_tone = "warn"
    elif sum(by_urgency.values()) > 0:
        sig_tone = "ok"
    with conn.cursor() as cur:
        cur.execute("SELECT verdict, confidence, created_at FROM qc_records ORDER BY created_at DESC LIMIT 1")
        qc = cur.fetchone()
    qc_tone = _verdict_tone(qc[0]) if qc else "none"
    order = {"none": 0, "ok": 1, "warn": 2, "alert": 3}
    for zid in ("prep", "masak", "plating"):
        tone = sig_tone if order[sig_tone] >= order[qc_tone] else qc_tone
        if tone == "none":
            zones[zid].update(tone="none", gate="simulasi", evidence=[],
                              text="Belum ada sinyal atau hasil QC untuk zona ini.")
        elif tone == "ok":
            zones[zid].update(tone="ok", gate="ok",
                              evidence=([f"qc_records.verdict={qc[0]} ({qc[1]:.2f})"] if qc and qc_tone == "ok" else [])
                                        + ([f"signals.low={by_urgency.get('low', 0)}"] if sig_tone == "ok" else []),
                              text="Tidak ada sinyal mendesak; hasil QC terakhir baik.")
        elif tone == "warn":
            zones[zid].update(tone="warn", gate="needs_review",
                              evidence=([f"qc_records.verdict={qc[0]}"] if qc and qc_tone == "warn" else [])
                                        + ([f"signals.medium/urgent={by_urgency.get('medium',0)+by_urgency.get('urgent',0)}"] if sig_tone == "warn" else []),
                              text="Ada sinyal perhatian atau hasil QC borderline.")
        else:
            zones[zid].update(tone="alert", gate="needs_review",
                              evidence=([f"qc_records.verdict={qc[0]}"] if qc and qc_tone == "alert" else [])
                                        + ([f"signals.high/critical={by_urgency.get('high',0)+by_urgency.get('critical',0)}"] if sig_tone == "alert" else []),
                              text="Ada sinyal mendesak atau hasil QC gagal.")
    has_real = any(z["tone"] != "none" for z in zones.values())
    return {"batch_id": bid, "batch_status": status, "zones": zones,
            "mode": "real" if has_real else "simulasi",
            "updated_at": updated_at,
            "note": ("Status dari data batch nyata." if has_real
                     else "Batch ada tapi belum ada bukti per zona; semua zona tanpa kesimpulan.")}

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

# --- Sync queue offline-first (siswa) + alert SSE ---
SYNC_CAP_PER_DAY = 100

def enqueue_sync(conn, *, siswa_id: str, idempotency_key: str, kind: str, prioritas: str = "normal", payload: dict | None = None) -> str:
    if not idempotency_key or len(idempotency_key) < 8 or len(idempotency_key) > 64:
        raise ValueError("idempotency_key_required")
    payload = payload or {}
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM sync_queue WHERE idempotency_key = %s", (idempotency_key,))
        seen = cur.fetchone()
        if seen:
            return seen[0]
        cur.execute("SELECT COUNT(*) FROM sync_queue WHERE siswa_id=%s AND created_at::date = CURRENT_DATE", (siswa_id,))
        count = cur.fetchone()[0] or 0
        if count >= SYNC_CAP_PER_DAY:
            cur.execute("DELETE FROM sync_queue WHERE id IN (SELECT id FROM sync_queue WHERE siswa_id=%s AND status='queued' AND prioritas<>'sos' ORDER BY created_at ASC LIMIT 1)", (siswa_id,))
            if cur.rowcount == 0:
                cur.execute("SELECT COUNT(*) FROM sync_queue WHERE siswa_id=%s AND created_at::date = CURRENT_DATE", (siswa_id,))
                count = cur.fetchone()[0] or 0
                if count >= SYNC_CAP_PER_DAY:
                    raise ValueError("sync_queue_full")
    sid = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute("INSERT INTO sync_queue(id, siswa_id, idempotency_key, kind, prioritas, status, payload, created_at, updated_at) VALUES (%s,%s,%s,%s,%s,'queued',%s,%s,%s)",
                    (sid, siswa_id, idempotency_key, kind, prioritas or "normal", json.dumps(payload), _now(), _now()))
    append_audit(conn, sid, f"sync_enqueued:{kind}:{prioritas or 'normal'}")
    conn.commit()
    return sid

def get_sync(conn, idempotency_key: str):
    with conn.cursor() as cur:
        cur.execute("SELECT id, siswa_id, idempotency_key, kind, prioritas, status, created_at, updated_at FROM sync_queue WHERE idempotency_key = %s", (idempotency_key,))
        return cur.fetchone()

def list_sync(conn, *, siswa_id: str, status: str | None = None, limit: int = 50):
    with conn.cursor() as cur:
        if status:
            cur.execute("SELECT id, idempotency_key, kind, prioritas, status, created_at FROM sync_queue WHERE siswa_id=%s AND status=%s ORDER BY CASE WHEN prioritas='sos' THEN 0 ELSE 1 END, created_at ASC LIMIT %s", (siswa_id, status, min(200, max(1, limit))))
        else:
            cur.execute("SELECT id, idempotency_key, kind, prioritas, status, created_at FROM sync_queue WHERE siswa_id=%s ORDER BY CASE WHEN prioritas='sos' THEN 0 ELSE 1 END, created_at ASC LIMIT %s", (siswa_id, min(200, max(1, limit))))
        return [{"id": r[0], "idempotency_key": r[1], "kind": r[2], "prioritas": r[3], "status": r[4], "created_at": str(r[5])} for r in cur.fetchall()]

def update_sync(conn, sid: str, *, status: str):
    with conn.cursor() as cur:
        cur.execute("UPDATE sync_queue SET status=%s, updated_at=%s WHERE id=%s", (status, _now(), sid))
    conn.commit()

def create_alert(conn, *, batch_id: str, school_id: str, pesan: str, incident_id: str | None = None,
                 status: str = "jangan_makan", siswa_id: str | None = None) -> str:
    aid = uuid.uuid4().hex
    with conn.cursor() as cur:
        cur.execute("INSERT INTO siswa_alerts(id, batch_id, school_id, status, pesan, incident_id, siswa_id, issued_at) "
                    "VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                    (aid, batch_id, school_id, status, pesan or "", incident_id, siswa_id, _now()))
    append_audit(conn, aid, f"siswa_alert:{status}:{batch_id}")
    conn.commit()
    return aid

def list_alerts(conn, *, school_id: str | None = None, batch_id: str | None = None,
                siswa_id: str | None = None, limit: int = 50):
    """Alert yang berlaku untuk satu siswa = alert siswa itu + broadcast sekolah
    (siswa_id NULL). Tanpa siswa_id -> perilaku lama (per sekolah/batch)."""
    cols = "id, batch_id, school_id, status, pesan, incident_id, siswa_id, issued_at"
    with conn.cursor() as cur:
        if siswa_id:
            if school_id:
                cur.execute(f"SELECT {cols} FROM siswa_alerts WHERE school_id=%s "
                            "AND (siswa_id=%s OR siswa_id IS NULL) ORDER BY issued_at DESC LIMIT %s",
                            (school_id, siswa_id, min(200, max(1, limit))))
            else:
                cur.execute(f"SELECT {cols} FROM siswa_alerts "
                            "WHERE siswa_id=%s OR siswa_id IS NULL ORDER BY issued_at DESC LIMIT %s",
                            (siswa_id, min(200, max(1, limit))))
            return [{"id": r[0], "batch_id": r[1], "school_id": r[2], "status": r[3], "pesan": r[4],
                     "incident_id": r[5], "siswa_id": r[6], "issued_at": str(r[7])} for r in cur.fetchall()]
        if batch_id:
            cur.execute("SELECT id, batch_id, school_id, status, pesan, incident_id, issued_at FROM siswa_alerts WHERE batch_id=%s ORDER BY issued_at DESC LIMIT %s", (batch_id, min(200, max(1, limit))))
        elif school_id:
            cur.execute("SELECT id, batch_id, school_id, status, pesan, incident_id, issued_at FROM siswa_alerts WHERE school_id=%s ORDER BY issued_at DESC LIMIT %s", (school_id, min(200, max(1, limit))))
        else:
            cur.execute("SELECT id, batch_id, school_id, status, pesan, incident_id, issued_at FROM siswa_alerts ORDER BY issued_at DESC LIMIT %s", (min(200, max(1, limit)),))
        return [{"id": r[0], "batch_id": r[1], "school_id": r[2], "status": r[3], "pesan": r[4], "incident_id": r[5], "issued_at": str(r[6])} for r in cur.fetchall()]

SETTING_KEYS = {"coldchain", "akg", "rag", "triage", "escalation", "harga_bahan"}

def _validate_setting(key: str, value: dict):
    def num(k):
        v = value.get(k)
        if v is not None and not isinstance(v, (int, float)):
            raise ValueError(f"{key}.{k} must be a number")
        return v
    if key == "coldchain":
        lo, hi = num("temp_min_c"), num("temp_max_c")
        if lo is not None and hi is not None and lo >= hi:
            raise ValueError("coldchain: temp_min_c must be < temp_max_c")
    elif key == "akg":
        lo, hi = num("energy_kcal_min"), num("energy_kcal_max")
        if lo is not None and hi is not None and lo >= hi:
            raise ValueError("akg: energy_kcal_min must be < energy_kcal_max")
    elif key == "rag":
        s = num("min_similarity")
        if s is not None and not (0 <= s <= 1):
            raise ValueError("rag: min_similarity must be between 0 and 1")
    elif key == "triage":
        c = num("min_confidence")
        if c is not None and not (0 <= c <= 1):
            raise ValueError("triage: min_confidence must be between 0 and 1")
    elif key == "escalation":
        t1, t2, t3 = num("tier1_minutes"), num("tier2_minutes"), num("tier3_minutes")
        for name, val in (("tier1_minutes", t1), ("tier2_minutes", t2), ("tier3_minutes", t3)):
            if val is not None and val <= 0:
                raise ValueError(f"escalation: {name} must be > 0")
        if t1 is not None and t2 is not None and t2 <= t1:
            raise ValueError("escalation: tier2_minutes must be > tier1_minutes")
        if t2 is not None and t3 is not None and t3 <= t2:
            raise ValueError("escalation: tier3_minutes must be > tier2_minutes")

def get_settings(conn) -> dict:
    with conn.cursor() as cur:
        cur.execute("SELECT key, value FROM app_settings")
        rows = {r[0]: r[1] for r in cur.fetchall()}
    # Sumber tunggal eskalasi: ESCALATION_*_MIN di config.py (5/10/30 mnt).
    # Nilai 5/10/30 ini habis diambil dari config.py — bukan aturan baru, hanya
    # ditulis ulang agar backend tidak berlawanan dengan apa yang dilihat owner.
    rows.setdefault("escalation", {
        "tier1_minutes": config.ESCALATION_CRITICAL_MIN,
        "tier2_minutes": config.ESCALATION_DINAS_MIN,
        "tier3_minutes": config.ESCALATION_WARN_MIN,
    })
    return rows

def put_setting(conn, key: str, value: dict, updated_by: str = "owner"):
    _validate_setting(key, value or {})
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO app_settings(key, value, updated_by, updated_at) VALUES (%s,%s,%s,%s) "
            "ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_by=EXCLUDED.updated_by, updated_at=EXCLUDED.updated_at",
            (key, json.dumps(value), updated_by, _now()))
    conn.commit()

# --- F05 menu-plans: bahan_lokal + menu_plans (FR-1) ---

def seed_bahan_lokal(conn, rows: list[dict]) -> int:
    """Tulis bahan dari fixture tkpi.csv (idempoten). Return jumlah baris."""
    with conn.cursor() as cur:
        for r in rows:
            per_100g = {z: v for z, v in r.items()
                        if z not in ("kode", "nama", "sumber_data", "kelompok", "jenis", "bdd", "catatan")}
            cur.execute(
                "INSERT INTO bahan_lokal(kode, nama, per_100g, harga_per_kg, sumber) "
                "VALUES (%s,%s,%s::jsonb,%s,%s) "
                "ON CONFLICT(kode) DO UPDATE SET nama=EXCLUDED.nama, per_100g=EXCLUDED.per_100g, sumber=EXCLUDED.sumber",
                (r["kode"], r.get("nama") or r["kode"], json.dumps(per_100g, ensure_ascii=False),
                 int(r.get("harga_per_kg") or 0), "tkpi.csv"))
        cur.execute("SELECT COUNT(*) FROM bahan_lokal")
        n = int(cur.fetchone()[0])
    conn.commit()
    return n

def save_menu_plan(conn, plan: dict) -> dict:
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO menu_plans(id, sppg_id, created_at, constraints, menu_plan, shopping_list, basis, gate) "
            "VALUES (%s,%s,%s,%s::jsonb,%s::jsonb,%s::jsonb,%s,%s)",
            (plan["id"], plan["sppg_id"], _now(), json.dumps(plan["constraints"], ensure_ascii=False),
             json.dumps(plan["menu_plan"], ensure_ascii=False),
             json.dumps(plan["shopping_list"], ensure_ascii=False),
             plan.get("basis", "hitung"), plan.get("gate", "needs_review")))
    conn.commit()
    return plan

def get_menu_plan(conn, plan_id: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute("SELECT id, sppg_id, created_at, constraints, menu_plan, shopping_list, basis, gate "
                    "FROM menu_plans WHERE id=%s", (plan_id,))
        r = cur.fetchone()
    if not r:
        return None
    return {"id": r[0], "sppg_id": r[1], "created_at": r[2],
            "constraints": r[3], "menu_plan": r[4], "shopping_list": r[5],
            "basis": r[6], "gate": r[7]}

# --- Bahan baku + makanan + komposisi per kuadran (F05 lanjutan) ---
BAHAN_SATUAN = ("g", "kg", "ml", "L", "pcs", "sdm", "sdt")
MAKANAN_KUADRAN = ("Q1", "Q2", "Q3", "Q4")

def _bahan_row(r) -> dict:
    return {"kode": r[0], "nama": r[1], "satuan": r[2],
            "isi_per_kemasan": float(r[3]) if r[3] is not None else None,
            "satuan_kemasan": r[4], "harga_per_satuan": r[5],
            "konversi_ke_gram": float(r[6]), "sumber": r[7]}

def list_bahan(conn) -> list[dict]:
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT kode, nama, satuan, isi_per_kemasan, satuan_kemasan, "
                        "harga_per_satuan, konversi_ke_gram, sumber FROM bahan_baku ORDER BY nama")
        except Exception:
            conn.rollback()
            return []
        return [_bahan_row(r) for r in cur.fetchall()]

def get_bahan(conn, kode: str) -> dict | None:
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT kode, nama, satuan, isi_per_kemasan, satuan_kemasan, "
                        "harga_per_satuan, konversi_ke_gram, sumber FROM bahan_baku WHERE kode=%s", (kode,))
        except Exception:
            conn.rollback()
            return None
        r = cur.fetchone()
        return _bahan_row(r) if r else None

def create_bahan(conn, *, kode: str, nama: str, satuan: str,
                 isi_per_kemasan=None, satuan_kemasan=None,
                 harga_per_satuan: int = 0, konversi_ke_gram: float,
                 sumber: str = "manual") -> dict:
    if satuan not in BAHAN_SATUAN:
        raise ValueError(f"satuan tidak dikenal: {satuan}")
    if satuan_kemasan is not None and satuan_kemasan not in BAHAN_SATUAN:
        raise ValueError(f"satuan_kemasan tidak dikenal: {satuan_kemasan}")
    if float(konversi_ke_gram) <= 0:
        raise ValueError("konversi_ke_gram harus > 0")
    if int(harga_per_satuan) < 0:
        raise ValueError("harga_per_satuan minimal 0")
    with conn.cursor() as cur:
        try:
            cur.execute(
                "INSERT INTO bahan_baku(kode, nama, satuan, isi_per_kemasan, satuan_kemasan, "
                "harga_per_satuan, konversi_ke_gram, sumber, created_at, updated_at) "
                "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                (kode, nama, satuan, isi_per_kemasan, satuan_kemasan,
                 int(harga_per_satuan), float(konversi_ke_gram), sumber, _now(), _now()))
        except Exception as e:
            conn.rollback()
            if "already exists" in str(e) or "duplicate" in str(e).lower():
                raise ValueError("kode_sudah_ada")
            raise
    conn.commit()
    return get_bahan(conn, kode)

def update_bahan(conn, kode: str, **fields) -> dict | None:
    allowed = {"nama", "satuan", "isi_per_kemasan", "satuan_kemasan",
               "harga_per_satuan", "konversi_ke_gram", "sumber"}
    sets, vals = [], []
    for k, v in fields.items():
        if k not in allowed or v is None:
            continue
        if k in ("satuan", "satuan_kemasan") and v not in BAHAN_SATUAN:
            raise ValueError(f"satuan tidak dikenal: {v}")
        if k == "konversi_ke_gram" and float(v) <= 0:
            raise ValueError("konversi_ke_gram harus > 0")
        if k == "harga_per_satuan" and int(v) < 0:
            raise ValueError("harga_per_satuan minimal 0")
        sets.append(f"{k}=%s")
        vals.append(v)
    if not sets:
        return get_bahan(conn, kode)
    with conn.cursor() as cur:
        try:
            cur.execute(f"UPDATE bahan_baku SET {', '.join(sets)}, updated_at=%s WHERE kode=%s",
                        (*vals, _now(), kode))
            gone = cur.rowcount == 0
        except Exception:
            conn.rollback()
            raise
    conn.commit()
    return None if gone else get_bahan(conn, kode)

def delete_bahan(conn, kode: str) -> str:
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT 1 FROM bahan_baku WHERE kode=%s", (kode,))
            if not cur.fetchone():
                return "not_found"
            cur.execute("SELECT 1 FROM makanan_komposisi WHERE bahan_kode=%s LIMIT 1", (kode,))
            if cur.fetchone():
                return "has_komposisi"
            cur.execute("DELETE FROM bahan_baku WHERE kode=%s", (kode,))
        except Exception:
            conn.rollback()
            return "not_found"
    conn.commit()
    return "deleted"

def _komposisi_rows(conn, makanan_id: str) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute("SELECT bahan_kode, qty, satuan FROM makanan_komposisi WHERE makanan_id=%s", (makanan_id,))
        return [{"bahan_kode": r[0], "qty": float(r[1]), "satuan": r[2]} for r in cur.fetchall()]

def _makanan_row(conn, r) -> dict:
    return {"id": r[0], "nama": r[1], "kuadran": r[2],
            "komposisi": _komposisi_rows(conn, r[0])}

def list_makanan(conn, kuadran: str | None = None) -> list[dict]:
    with conn.cursor() as cur:
        try:
            if kuadran:
                if kuadran not in MAKANAN_KUADRAN:
                    raise ValueError(f"kuadran tidak dikenal: {kuadran}")
                cur.execute("SELECT id, nama, kuadran FROM makanan WHERE kuadran=%s ORDER BY nama", (kuadran,))
            else:
                cur.execute("SELECT id, nama, kuadran FROM makanan ORDER BY nama")
        except ValueError:
            raise
        except Exception:
            conn.rollback()
            return []
        return [_makanan_row(conn, r) for r in cur.fetchall()]

def get_makanan(conn, makanan_id: str) -> dict | None:
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT id, nama, kuadran FROM makanan WHERE id=%s", (makanan_id,))
        except Exception:
            conn.rollback()
            return None
        r = cur.fetchone()
        return _makanan_row(conn, r) if r else None

def create_makanan(conn, *, nama: str, kuadran: str,
                   komposisi: list[dict] | None = None) -> dict:
    if kuadran not in MAKANAN_KUADRAN:
        raise ValueError(f"kuadran tidak dikenal: {kuadran}")
    mid = "MKN-" + uuid.uuid4().hex[:6].upper()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO makanan(id, nama, kuadran, created_at, updated_at) VALUES (%s,%s,%s,%s,%s)",
                    (mid, nama, kuadran, _now(), _now()))
    conn.commit()
    if komposisi:
        _set_komposisi(conn, mid, komposisi)
    return get_makanan(conn, mid)

def update_makanan(conn, makanan_id: str, **fields) -> dict | None:
    allowed = {"nama", "kuadran"}
    sets, vals = [], []
    for k, v in fields.items():
        if k not in allowed or v is None:
            continue
        if k == "kuadran" and v not in MAKANAN_KUADRAN:
            raise ValueError(f"kuadran tidak dikenal: {v}")
        sets.append(f"{k}=%s")
        vals.append(v)
    if not sets:
        return get_makanan(conn, makanan_id)
    with conn.cursor() as cur:
        cur.execute(f"UPDATE makanan SET {', '.join(sets)}, updated_at=%s WHERE id=%s",
                    (*vals, _now(), makanan_id))
        gone = cur.rowcount == 0
    conn.commit()
    return None if gone else get_makanan(conn, makanan_id)

def delete_makanan(conn, makanan_id: str) -> str:
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM makanan WHERE id=%s", (makanan_id,))
        if not cur.fetchone():
            return "not_found"
        cur.execute("DELETE FROM makanan WHERE id=%s", (makanan_id,))
    conn.commit()
    return "deleted"

def _set_komposisi(conn, makanan_id: str, komposisi: list[dict]) -> None:
    if get_makanan(conn, makanan_id) is None:
        raise KeyError("not_found")
    if len(komposisi) > 50:
        raise ValueError("komposisi maksimal 50 baris")
    seen = set()
    for item in komposisi:
        kode = item.get("bahan_kode")
        if kode in seen:
            raise ValueError(f"bahan ganda: {kode}")
        seen.add(kode)
        if item.get("satuan") not in BAHAN_SATUAN:
            raise ValueError(f"satuan tidak dikenal: {item.get('satuan')}")
        if float(item.get("qty") or 0) <= 0:
            raise ValueError("qty harus > 0")
        if get_bahan(conn, kode) is None:
            raise KeyError(f"bahan_not_found:{kode}")
    with conn.cursor() as cur:
        cur.execute("DELETE FROM makanan_komposisi WHERE makanan_id=%s", (makanan_id,))
        for item in komposisi:
            cur.execute("INSERT INTO makanan_komposisi(makanan_id, bahan_kode, qty, satuan, created_at) "
                        "VALUES (%s,%s,%s,%s,%s)",
                        (makanan_id, item["bahan_kode"], float(item["qty"]), item["satuan"], _now()))
    conn.commit()

def set_makanan_komposisi(conn, makanan_id: str, komposisi: list[dict]) -> dict:
    _set_komposisi(conn, makanan_id, komposisi)
    return get_makanan(conn, makanan_id)

# --- Kebutuhan bahan per SPPG (F05 lanjutan + F12) ---
def _sppg_bahan_row(r) -> dict:
    return {"sppg_id": r[0], "bahan_kode": r[1], "qty": float(r[2]), "satuan": r[3],
            "sumber": r[4], "plan_id": r[5]}

def list_sppg_bahan(conn, sppg_id: str) -> list[dict] | None:
    if get_sppg(conn, sppg_id) is None:
        return None
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT sppg_id, bahan_kode, qty, satuan, sumber, plan_id "
                        "FROM sppg_bahan WHERE sppg_id=%s ORDER BY bahan_kode", (sppg_id,))
        except Exception:
            conn.rollback()
            return []
        return [_sppg_bahan_row(r) for r in cur.fetchall()]

def set_sppg_bahan(conn, sppg_id: str, items: list[dict], *,
                   sumber: str = "manual", plan_id: str | None = None) -> list[dict]:
    """Ganti seluruh kebutuhan bahan SPPG (sumber manual atau salinan plan)."""
    if get_sppg(conn, sppg_id) is None:
        raise KeyError("not_found")
    if len(items) > 200:
        raise ValueError("items maksimal 200 baris")
    seen = set()
    for it in items:
        kode = it.get("bahan_kode")
        if kode in seen:
            raise ValueError(f"bahan ganda: {kode}")
        seen.add(kode)
        if it.get("satuan") not in BAHAN_SATUAN:
            raise ValueError(f"satuan tidak dikenal: {it.get('satuan')}")
        if float(it.get("qty") or 0) < 0:
            raise ValueError("qty minimal 0")
    with conn.cursor() as cur:
        cur.execute("DELETE FROM sppg_bahan WHERE sppg_id=%s AND sumber=%s",
                    (sppg_id, sumber if sumber == "manual" else f"plan:{plan_id}"))
        for it in items:
            cur.execute("INSERT INTO sppg_bahan(sppg_id, bahan_kode, qty, satuan, sumber, plan_id, updated_at) "
                        "VALUES (%s,%s,%s,%s,%s,%s,%s)",
                        (sppg_id, it["bahan_kode"], float(it["qty"]), it["satuan"], sumber, plan_id, _now()))
    conn.commit()
    return list_sppg_bahan(conn, sppg_id)

def import_sppg_bahan_from_plan(conn, sppg_id: str, plan_id: str) -> list[dict]:
    """Salin shopping_list menu-plans -> kebutuhan SPPG (sumber plan:<id>).

    Konversi: kode TKPI dicari di bahan_baku; bila ketemu, total_g dijadikan
    satuan bahan (total_g / konversi_ke_gram); bila tidak, disimpan gram.
    Idempoten: lari ulang dengan plan sama menimpa baris sumber itu saja
    (baris manual tidak tersentuh).
    """
    if get_sppg(conn, sppg_id) is None:
        raise KeyError("sppg_not_found")
    plan = get_menu_plan(conn, plan_id)
    if plan is None:
        raise KeyError("plan_not_found")
    if plan.get("sppg_id") != sppg_id:
        raise ValueError("plan_beda_sppg")
    items = []
    unregistered = []
    for b in plan.get("shopping_list") or []:
        kode = b.get("kode")
        total_g = float(b.get("total_g") or 0)
        bahan = get_bahan(conn, kode) if kode else None
        if bahan and float(bahan.get("konversi_ke_gram") or 0) > 0 and bahan.get("satuan") != "g":
            qty = total_g / float(bahan["konversi_ke_gram"])
            satuan = bahan["satuan"]
        else:
            qty, satuan = total_g, "g"
            if kode and bahan is None:
                unregistered.append(kode)
        items.append({"bahan_kode": kode, "qty": round(qty, 2), "satuan": satuan})
    rows = set_sppg_bahan(conn, sppg_id, items, sumber=f"plan:{plan_id}", plan_id=plan_id)
    warnings = [f"{k} belum terdaftar di bahan_baku — qty dalam gram" for k in sorted(set(unregistered))]
    return {"items": rows, "warnings": warnings}

# --- Kartu stok per SPPG: kebutuhan vs pemakaian (F05 lanjutan) ---
STOK_BATAS_MENIPIS = 0.2  # sisa < 20% kebutuhan -> menipis

def get_sppg_stok(conn, sppg_id: str) -> list[dict] | None:
    """Agregat per bahan: butuh (manual+plan) vs pakai -> sisa + status.

    Satuan berbeda tidak dikonversi lintas satuan: agregasi per (kode, satuan).
    Status: habis (sisa<=0) | menipis (sisa<20% butuh) | aman.
    """
    rows = list_sppg_bahan(conn, sppg_id)
    if rows is None:
        return None
    pakai: dict[tuple[str, str], float] = {}
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT bahan_kode, satuan, SUM(qty) FROM sppg_pemakaian "
                        "WHERE sppg_id=%s GROUP BY bahan_kode, satuan", (sppg_id,))
            for kode, satuan, total in cur.fetchall():
                pakai[(kode, satuan)] = float(total or 0)
        except Exception:
            conn.rollback()
    butuh: dict[tuple[str, str], float] = {}
    for r in rows:
        butuh[(r["bahan_kode"], r["satuan"])] = butuh.get((r["bahan_kode"], r["satuan"]), 0.0) + float(r["qty"])
    out = []
    for (kode, satuan), need in sorted(butuh.items()):
        used = pakai.get((kode, satuan), 0.0)
        sisa = round(need - used, 2)
        status = "habis" if sisa <= 0 else ("menipis" if need > 0 and sisa < need * STOK_BATAS_MENIPIS else "aman")
        out.append({"bahan_kode": kode, "satuan": satuan, "butuh": round(need, 2),
                    "terpakai": round(used, 2), "sisa": sisa, "status": status})
    return out

def use_sppg_bahan(conn, sppg_id: str, items: list[dict]) -> list[dict]:
    """Catat pemakaian; stok (butuh-pakai) tidak boleh negatif per (kode, satuan)."""
    if get_sppg(conn, sppg_id) is None:
        raise KeyError("not_found")
    if len(items) > 200:
        raise ValueError("items maksimal 200 baris")
    stok = {(r["bahan_kode"], r["satuan"]): (r["butuh"], r["terpakai"], r["sisa"])
            for r in (get_sppg_stok(conn, sppg_id) or [])}
    for it in items:
        if it.get("satuan") not in BAHAN_SATUAN:
            raise ValueError(f"satuan tidak dikenal: {it.get('satuan')}")
        if float(it.get("qty") or 0) <= 0:
            raise ValueError("qty harus > 0")
        key = (it.get("bahan_kode"), it.get("satuan"))
        sisa = stok.get(key, (0.0, 0.0, 0.0))[2]
        if float(it["qty"]) > sisa + 1e-9:
            raise ValueError(f"stok tidak cukup: {it.get('bahan_kode')} sisa {sisa} {it.get('satuan')}")
    with conn.cursor() as cur:
        for it in items:
            cur.execute("INSERT INTO sppg_pemakaian(id, sppg_id, bahan_kode, qty, satuan, created_at) "
                        "VALUES (%s,%s,%s,%s,%s,%s)",
                        (__import__("uuid").uuid4().hex, sppg_id, it["bahan_kode"],
                         float(it["qty"]), it["satuan"], _now()))
    conn.commit()
    return get_sppg_stok(conn, sppg_id)

def update_outbox(conn, oid: str, *, status: str, last_error: str | None = None, attempts: int | None = None):
    with conn.cursor() as cur:
        cur.execute("UPDATE outbox SET status=%s, last_error=%s, attempts=COALESCE(%s, attempts), updated_at=%s WHERE id=%s",
                    (status, last_error, attempts, _now(), oid))
    conn.commit()

# --- Registry provider LLM (pola pendaftaran, tanpa vendor lock-in) ---
PROVIDER_KINDS = ("openai_compatible", "google")
PROVIDER_CAPS = ("chat", "vision", "stt", "embed", "tts", "rerank", "router")

def _provider_row(r) -> dict:
    return {"id": r[0], "name": r[1], "kind": r[2], "base_url": r[3],
            "api_key_env": r[4], "models": r[5] if isinstance(r[5], dict) else {},
            "is_default": bool(r[6]), "enabled": bool(r[7]),
            "created_at": str(r[8]), "updated_at": str(r[9])}

def list_providers(conn) -> list[dict]:
    with conn.cursor() as cur:
        cur.execute("SELECT id, name, kind, base_url, api_key_env, models, is_default, enabled, "
                    "created_at, updated_at FROM providers ORDER BY is_default DESC, name ASC")
        return [_provider_row(r) for r in cur.fetchall()]

def get_provider(conn, pid: str) -> dict | None:
    with conn.cursor() as cur:
        cur.execute("SELECT id, name, kind, base_url, api_key_env, models, is_default, enabled, "
                    "created_at, updated_at FROM providers WHERE id=%s", (pid,))
        r = cur.fetchone()
        return _provider_row(r) if r else None

def create_provider(conn, *, name: str, kind: str, base_url: str, api_key_env: str,
                    models: dict, is_default: bool = False, enabled: bool = True) -> dict:
    if kind not in PROVIDER_KINDS:
        raise ValueError(f"kind tidak dikenal: {kind}")
    clean = {k: str(v).strip() for k, v in (models or {}).items()
             if k in PROVIDER_CAPS and str(v).strip()}
    pid = uuid.uuid4().hex
    now = _now()
    with conn.cursor() as cur:
        if is_default:
            cur.execute("UPDATE providers SET is_default=false")
        cur.execute(
            "INSERT INTO providers(id, name, kind, base_url, api_key_env, models, is_default, enabled, created_at, updated_at) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (pid, name.strip(), kind, base_url.rstrip("/"), api_key_env.strip() or "LLM_API_KEY",
             json.dumps(clean), bool(is_default), bool(enabled), now, now))
    conn.commit()
    return get_provider(conn, pid)

def update_provider(conn, pid: str, **fields) -> dict | None:
    allowed = {"name", "kind", "base_url", "api_key_env", "models", "is_default", "enabled"}
    sets, vals = [], []
    for k, v in fields.items():
        if k not in allowed or v is None:
            continue
        if k == "kind" and v not in PROVIDER_KINDS:
            raise ValueError(f"kind tidak dikenal: {v}")
        if k == "models":
            v = {kk: str(vv).strip() for kk, vv in (v or {}).items()
                 if kk in PROVIDER_CAPS and str(vv).strip()}
            vals.append(json.dumps(v))
        elif k == "base_url":
            vals.append(str(v).rstrip("/"))
        else:
            vals.append(v)
        sets.append(f"{k}=%s")
    if not sets:
        return get_provider(conn, pid)
    with conn.cursor() as cur:
        if fields.get("is_default"):
            cur.execute("UPDATE providers SET is_default=false WHERE id<>%s", (pid,))
        sets.append("updated_at=%s")
        vals.append(_now())
        cur.execute(f"UPDATE providers SET {', '.join(sets)} WHERE id=%s", (*vals, pid))
    conn.commit()
    return get_provider(conn, pid)

def delete_provider(conn, pid: str) -> bool:
    with conn.cursor() as cur:
        cur.execute("DELETE FROM providers WHERE id=%s", (pid,))
        gone = cur.rowcount > 0
    conn.commit()
    return gone


# --- Cek harga + device-link QR (P1, 2026-12-02; skills: design-postgres-tables) ---
# Normalisasi SQL: harga = fakta per baris nota (invoices.rows JSONB), acuan katalog
# di bahan_baku.harga_per_satuan. Tanpa tabel harga baru (hindari duplikat sumber).

def price_benchmark(conn, bahan_kode: str, bahan_nama: str, days: int, min_sample: int) -> dict:
    """Acuan harga: median katalog + median baris nota `days` hari terakhir.

    Kuartil dihitung di Python (statistik urutan, bukan agregat rahasia DB).
    `cukup_data` False bila n_sample < min_sample -> verdict wajib tidak_ada_acuan.
    """
    import statistics as _st
    samples: list[float] = []
    katalog: float | None = None
    with conn.cursor() as cur:
        try:
            cur.execute("SELECT harga_per_satuan FROM bahan_baku WHERE kode=%s", (bahan_kode,))
            r = cur.fetchone()
            if r and r[0]:
                katalog = float(r[0])
        except Exception:
            conn.rollback()
    with conn.cursor() as cur:
        try:
            cur.execute(
                """SELECT (elem->>'harga_satuan')::DOUBLE PRECISION
                   FROM invoices, jsonb_array_elements(rows) AS elem
                   WHERE created_at >= now() - (%s || ' days')::INTERVAL
                     AND elem->>'harga_satuan' ~ '^[0-9]+(\\.[0-9]+)?$'
                     AND elem->>'nama' ILIKE %s
                   LIMIT 200""",
                (str(int(days)), f"%{bahan_nama.strip()}%"))
            samples = [float(r[0]) for r in cur.fetchall() if r[0] and float(r[0]) > 0]
        except Exception:
            conn.rollback()
            samples = []
    if katalog and katalog > 0:
        samples.append(katalog)
    n = len(samples)
    if n < min_sample:
        return {"median": None, "p25": None, "p75": None, "n_sample": n,
                "window_hari": int(days), "cukup_data": False}
    s = sorted(samples)
    qs = _st.quantiles(s, n=4, method="exclusive") if n >= 4 else [s[0], s[-1]]
    return {"median": round(_st.median(s), 2),
            "p25": round(qs[0], 2), "p75": round(qs[-1], 2),
            "n_sample": n, "window_hari": int(days), "cukup_data": True}


def create_device_link(conn, school_id: str, dibuat_oleh: str = "", ttl_min: int = 15) -> dict:
    """Buat kode QR sekali-pakai untuk ikat perangkat (tanpa sesi, tanpa tebak)."""
    code = __import__("uuid").uuid4().hex
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO device_links(code, school_id, dibuat_oleh, kedaluwarsa, dibuat_pada) "
            "VALUES (%s,%s,%s, now() + (%s || ' minutes')::INTERVAL, %s) "
            "RETURNING code, school_id, kedaluwarsa",
            (code, school_id, dibuat_oleh, str(int(ttl_min)), _now()))
        r = cur.fetchone()
    conn.commit()
    return {"code": r[0], "school_id": r[1],
            "kedaluwarsa": r[2].isoformat() if r[2] else None}


def redeem_device_link(conn, code: str) -> dict | None:
    """Tukar kode QR jadi school_id. Sekali pakai + cek kedaluwarsa (atomic)."""
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE device_links SET dipakai=TRUE, dipakai_pada=%s "
            "WHERE code=%s AND dipakai=FALSE AND kedaluwarsa > now() "
            "RETURNING school_id",
            (_now(), (code or "").strip()))
        r = cur.fetchone()
    conn.commit()
    if not r:
        return None
    return get_school(conn, r[0])
