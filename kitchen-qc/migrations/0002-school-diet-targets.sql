-- 0002-school-diet-targets.sql
-- Target kuota + diet per sekolah (F13/F24): 1 baris per school_id.
-- Idempoten: CREATE IF NOT EXISTS; re-run aman. Dilacak via schema_migrations (ADR-0016).
-- P4: agregat per sekolah, tanpa nama siswa. pantangan.school_id NULL = data lama.

CREATE TABLE IF NOT EXISTS school_diet_targets (
  school_id TEXT PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  total_siswa INTEGER NOT NULL CHECK (total_siswa >= 0),
  target_porsi_harian INTEGER NOT NULL CHECK (target_porsi_harian >= 0),
  halal_saja BOOLEAN NOT NULL DEFAULT TRUE,
  jumlah_non_halal INTEGER NOT NULL DEFAULT 0 CHECK (jumlah_non_halal >= 0),
  vegetarian INTEGER NOT NULL DEFAULT 0 CHECK (vegetarian >= 0),
  alergi JSONB NOT NULL DEFAULT '{}',
  diet_lain JSONB NOT NULL DEFAULT '{}',
  catatan TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE pantangan ADD COLUMN IF NOT EXISTS school_id TEXT REFERENCES schools(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_pantangan_school ON pantangan(school_id);
