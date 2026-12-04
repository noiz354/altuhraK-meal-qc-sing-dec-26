-- 0005-siswa.sql
-- Pendaftaran siswa per sekolah (2026-12-02, diadaptasi dari
-- adopt/face-attend-repos/facial-attendance-system pola registrasi + enroll).
-- P4: TANPA nama asli anak — kolom nama_samaran opsional, identitas = siswa_ref
-- pseudonim (^[A-Z0-9]{4,6}$). Foto wajah TIDAK disimpan (hanya status enroll
-- + face:sha256 evidence di kolom enroll_status); embedding dibuang setelah match
-- kecuali consent+DPIA (ADR-0008) — kolom face_template BLOB NULL default.
-- Idempoten: CREATE IF NOT EXISTS; re-run aman (ADR-0016).

CREATE TABLE IF NOT EXISTS siswa (
  siswa_ref TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  nama_samaran TEXT NOT NULL DEFAULT '',
  kelas TEXT NOT NULL DEFAULT '',
  alergi TEXT NOT NULL DEFAULT '',
  pola_makan TEXT NOT NULL DEFAULT 'halal',
  kontak_ortu TEXT,
  face_enrolled BOOLEAN NOT NULL DEFAULT FALSE,
  enroll_status TEXT NOT NULL DEFAULT 'belum',
  face_template BYTEA,
  consent_ortu BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_siswa_school ON siswa(school_id, siswa_ref);
