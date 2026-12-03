-- 0009-supplier-purchases.sql
-- Traceability sampai supplier + susut bahan (Fase 1, 1 invoice = 1 supplier).
-- Idempoten (ADR-0016): CREATE/ALTER IF NOT EXISTS + ON CONFLICT; re-run aman.
-- Rollback (jalankan manual, TIDAK ditaruh di folder ini karena
-- _run_migrations mengeksekusi semua *.sql):
--   DROP TABLE IF EXISTS bahan_susut;
--   DROP TABLE IF EXISTS supplier_payments;
--   ALTER TABLE invoices DROP COLUMN IF EXISTS supplier_id;
-- (DROP = data hilang; fork/backup DB sebelum rollback.)

-- 1 invoice = 1 supplier (dipilih saat verifikasi nota, bukan ditebak OCR).
-- NULL = nota lama/belum dikaitkan (bukan 0). FK RESTRICT: supplier bertransaksi
-- tidak bisa dihapus diam-diam.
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

-- Pembayaran ke supplier: terpisah dari invoice_payments (lunas internal F21)
-- dan invoice_pengajuan (pemerintah F04). Satu baris per invoice (1=1).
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

-- Susut (depresiasi) bahan per supplier: terima − pakai − sisa_opname.
-- sumber terima = nota pembelian (invoice_id opsional, boleh NULL bila catat manual).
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
