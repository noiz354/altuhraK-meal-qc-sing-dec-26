-- 0008-suppliers-and-alert-siswa.sql
-- Menutup OQ-11 + OQ-12 dari docs/work/2026-12-02-audit-api-endpoints-fr6.md.
--
-- OQ-11: tidak ada entitas master pemasok. `supplier_evals.supplier_id` dan
--        `routes.suppliers[].supplier_id` hanya label bebas, sehingga
--        "pemasok tidak ada" tidak bisa dibedakan dari "belum punya eval".
--        Sekarang ada tabel `suppliers`; eval pertama untuk nama baru tetap
--        boleh (auto-register di handler), GET untuk nama tak dikenal -> 404.
--
-- OQ-12: `siswa_alerts` tidak punya kolom siswa. Alert broadcast memang per
--        SEKOLAH, tetapi frontend mengirim `siswa_id` dan mengira alert-nya
--        per siswa. Kolom `siswa_id` NULL = alert sekolah (broadcast),
--        terisi = alert untuk satu siswa.
--
-- Idempoten (ADR-0016): CREATE/ALTER IF NOT EXISTS + ON CONFLICT; re-run aman.
-- Rollback (jalankan manual, TIDAK ditaruh di folder ini karena
-- _run_migrations mengeksekusi semua *.sql):
--   ALTER TABLE siswa_alerts DROP CONSTRAINT IF EXISTS fk_siswa_alerts_siswa;
--   DROP INDEX IF EXISTS idx_siswa_alerts_siswa;
--   ALTER TABLE siswa_alerts DROP COLUMN IF EXISTS siswa_id;
--   ALTER TABLE supplier_evals DROP CONSTRAINT IF EXISTS fk_supplier_evals_supplier;
--   DROP TABLE IF EXISTS suppliers;
-- (DROP COLUMN/TABLE = data hilang; fork/backup DB sebelum rollback.)

-- ---------------------------------------------------------------- suppliers
-- 3NF: identitas pemasok disimpan sekali; eval & rute hanya mereferensikan id.
-- sppg_id NULL = pemasok lintas SPPG (belum ditugaskan ke dapur tertentu).
CREATE TABLE IF NOT EXISTS suppliers (
  supplier_id TEXT PRIMARY KEY,
  nama        TEXT NOT NULL,
  sppg_id     TEXT REFERENCES sppg(id) ON DELETE SET NULL,
  kontak      TEXT NOT NULL DEFAULT '',
  aktif       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_suppliers_sppg ON suppliers(sppg_id);
-- Pencarian nama di picker (ILIKE/LOWER) tanpa seq scan.
CREATE INDEX IF NOT EXISTS idx_suppliers_nama_lower ON suppliers(LOWER(nama));

-- Backfill: setiap supplier_id yang sudah punya eval dianggap pemasok sah,
-- supaya data lama tidak mendadak 404. nama awal = id (bisa dilengkapi nanti).
INSERT INTO suppliers (supplier_id, nama)
SELECT DISTINCT supplier_id, supplier_id FROM supplier_evals
ON CONFLICT (supplier_id) DO NOTHING;

-- FK penegak untuk baris BARU. NOT VALID: baris lama tidak dipindai (backfill
-- di atas sudah menjamin), sehingga migrasi tidak memblokir tabel.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_supplier_evals_supplier') THEN
    ALTER TABLE supplier_evals
      ADD CONSTRAINT fk_supplier_evals_supplier
      FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT
      NOT VALID;
  END IF;
END $$;

-- ------------------------------------------------- siswa_alerts.siswa_id
-- Nullable, tanpa default -> metadata-only (tidak menulis ulang tabel).
ALTER TABLE siswa_alerts ADD COLUMN IF NOT EXISTS siswa_id TEXT;
CREATE INDEX IF NOT EXISTS idx_siswa_alerts_siswa ON siswa_alerts(siswa_id, issued_at);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_siswa_alerts_siswa') THEN
    ALTER TABLE siswa_alerts
      ADD CONSTRAINT fk_siswa_alerts_siswa
      FOREIGN KEY (siswa_id) REFERENCES siswa(siswa_ref) ON DELETE SET NULL
      NOT VALID;
  END IF;
END $$;
