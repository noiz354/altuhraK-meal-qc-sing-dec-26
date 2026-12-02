-- 0006-cctv-cameras-alerts.sql
-- CCTV-03: kamera dapur + alert YOLO (dedup 30 dtk). Idempoten; dilacak ADR-0016.
-- Catatan: tabel ini sudah ada di SCHEMA inline; migrasi untuk deploy cloud.

CREATE TABLE IF NOT EXISTS cameras (
  id TEXT PRIMARY KEY, dapur_id TEXT NOT NULL, name TEXT NOT NULL,
  rtsp_url TEXT NOT NULL, hls_url TEXT NOT NULL, webrtc_url TEXT NOT NULL,
  zone TEXT NOT NULL DEFAULT 'dapur', status TEXT NOT NULL DEFAULT 'aktif',
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY, camera_id TEXT NOT NULL REFERENCES cameras(id),
  zone TEXT NOT NULL, class TEXT NOT NULL, confidence DOUBLE PRECISION NOT NULL,
  bbox_seq JSONB NOT NULL DEFAULT '[]', dedup_key TEXT NOT NULL UNIQUE,
  alert TEXT, created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_alerts_camera_created ON alerts(camera_id, created_at DESC);

-- 2026-12-02: auto-register siaran — siapa mulai + kapan (tanpa ubah ID kamera).
ALTER TABLE cameras ADD COLUMN IF NOT EXISTS started_by TEXT;
ALTER TABLE cameras ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
