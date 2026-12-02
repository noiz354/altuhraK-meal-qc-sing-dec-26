-- 0004-sppg-bahan.sql
-- Kebutuhan/stok bahan per SPPG (F05 lanjutan + F12).
-- Idempoten: CREATE IF NOT EXISTS; re-run aman. Dilacak via schema_migrations (ADR-0016).
-- Sumber: 'manual' (permintaan/entri dapur) atau 'plan:<plan_id>' (salinan shopping_list menu-plans).
-- bahan_kode SENGAJA tanpa FK ke bahan_baku: shopping_list memakai kode TKPI
-- yang belum tentu terdaftar di bahan_baku; qty disimpan dalam satuan bahan
-- bila kode dikenal (total_g / konversi_ke_gram), bila tidak dalam gram.

CREATE TABLE IF NOT EXISTS sppg_bahan (
  sppg_id TEXT NOT NULL REFERENCES sppg(id) ON DELETE CASCADE,
  bahan_kode TEXT NOT NULL,
  qty NUMERIC NOT NULL CHECK (qty >= 0),
  satuan TEXT NOT NULL CHECK (satuan IN ('g','kg','ml','L','pcs','sdm','sdt')),
  sumber TEXT NOT NULL DEFAULT 'manual',
  plan_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (sppg_id, bahan_kode)
);
CREATE INDEX IF NOT EXISTS idx_sppg_bahan_sppg ON sppg_bahan(sppg_id);

-- Pemakaian bahan per SPPG (kartu stok = kebutuhan - pemakaian).
CREATE TABLE IF NOT EXISTS sppg_pemakaian (
  id TEXT PRIMARY KEY,
  sppg_id TEXT NOT NULL REFERENCES sppg(id) ON DELETE CASCADE,
  bahan_kode TEXT NOT NULL,
  qty NUMERIC NOT NULL CHECK (qty > 0),
  satuan TEXT NOT NULL CHECK (satuan IN ('g','kg','ml','L','pcs','sdm','sdt')),
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sppg_pemakaian_sppg ON sppg_pemakaian(sppg_id, bahan_kode, satuan);
