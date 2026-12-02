-- 0003-invoice-pengajuan.sql
-- Pengajuan pemerintah F04: status bayar instansi + janji bayar per nota.
-- Idempoten: CREATE IF NOT EXISTS; re-run aman. Dilacak via schema_migrations (ADR-0016).
-- Tabel invoices/invoice_payments tidak diubah (hanya baca + sinkron dibayar).

CREATE TABLE IF NOT EXISTS invoice_pengajuan (
  invoice_id TEXT PRIMARY KEY REFERENCES invoices(id) ON DELETE CASCADE,
  status_bayar TEXT NOT NULL DEFAULT 'diajukan'
    CHECK (status_bayar IN ('diajukan', 'dibayar', 'janji_bayar')),
  janji_bayar_tanggal TEXT,
  catatan TEXT,
  diajukan_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL
);
