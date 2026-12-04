-- 0003-bahan-makanan.sql
-- Bahan baku + makanan + komposisi per kuadran (F05 lanjutan, ADR: satuan eksplisit).
-- Idempoten: CREATE IF NOT EXISTS; re-run aman. Dilacak via schema_migrations (ADR-0016).
-- bahan_lokal (tkpi.csv) TIDAK diubah: tetap sumber gizi per 100 g.
-- Satuan disimpan eksplisit per baris (kolom satuan), bukan implisit gram.

CREATE TABLE IF NOT EXISTS bahan_baku (
  kode TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  satuan TEXT NOT NULL CHECK (satuan IN ('g','kg','ml','L','pcs','sdm','sdt')),
  isi_per_kemasan NUMERIC,
  satuan_kemasan TEXT CHECK (satuan_kemasan IS NULL OR satuan_kemasan IN ('g','kg','ml','L','pcs')),
  harga_per_satuan INTEGER NOT NULL DEFAULT 0 CHECK (harga_per_satuan >= 0),
  konversi_ke_gram NUMERIC NOT NULL CHECK (konversi_ke_gram > 0),
  sumber TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bahan_baku_nama ON bahan_baku(nama);

CREATE TABLE IF NOT EXISTS makanan (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  kuadran TEXT NOT NULL CHECK (kuadran IN ('Q1','Q2','Q3','Q4')),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_makanan_kuadran ON makanan(kuadran);

CREATE TABLE IF NOT EXISTS makanan_komposisi (
  makanan_id TEXT NOT NULL REFERENCES makanan(id) ON DELETE CASCADE,
  bahan_kode TEXT NOT NULL REFERENCES bahan_baku(kode) ON DELETE RESTRICT,
  qty NUMERIC NOT NULL CHECK (qty > 0),
  satuan TEXT NOT NULL CHECK (satuan IN ('g','kg','ml','L','pcs','sdm','sdt')),
  created_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (makanan_id, bahan_kode)
);
CREATE INDEX IF NOT EXISTS idx_komposisi_makanan ON makanan_komposisi(makanan_id);
CREATE INDEX IF NOT EXISTS idx_komposisi_bahan ON makanan_komposisi(bahan_kode);
