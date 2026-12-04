-- 0007: acuan harga bahan dari nota riil (cek harga P1).
-- Prinsip 3NF: harga = fakta per baris nota (invoice_rows), bukan kolom duplikat.
-- invoices.rows adalah JSONB; ekstraksi dilakukan di query benchmark (jsonb_to_recordset),
-- indeks GIN yang sudah ada dipakai untuk containment bila perlu.
-- Yang baru di sini hanya: (1) indeks fungsional nama_baris ternormalisasi agar ILIKE
-- benchmark cepat, (2) tabel device_links untuk QR aman tanpa sesi.

-- (1) Indeks ekspresi untuk pencarian nama bahan di katalog (dipakai picker cek harga).
CREATE INDEX IF NOT EXISTS idx_bahan_baku_nama_lower ON bahan_baku (LOWER(nama));

-- (2) Kode sekali-pakai untuk ikat perangkat via QR (pengganti ketik ID, aman tanpa sesi).
-- Alur: owner/dapur buat kode (TTL 15 menit, 1x pakai) -> tampil sebagai QR ->
-- HP sekolah pindai (isi otomatis, tanpa ketik) -> server tukar kode jadi school_id.
-- Kode acak 128-bit (gen_random_uuid), tidak bisa ditebak; tidak ada secret sesi.
CREATE TABLE IF NOT EXISTS device_links (
  code TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  dibuat_oleh TEXT NOT NULL DEFAULT '',
  dipakai BOOLEAN NOT NULL DEFAULT FALSE,
  dipakai_pada TIMESTAMPTZ,
  kedaluwarsa TIMESTAMPTZ NOT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_device_links_school ON device_links(school_id, dibuat_pada);
