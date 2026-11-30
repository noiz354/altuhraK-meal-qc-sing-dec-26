# F04 SPEC — Supplier Invoice & Gizi OCR-to-ERP

> **Feature ID** F04 · **Spec** v0.3 · **Spec status** Draft · **Impl status** PARTIAL
> **Owner** TBD · **Diperbarui** 2026-11-30 (sinkron AT-06) · **Layar** D04
> **Endpoint** `POST /v1/invoices` · **Modul** `app/api.py` + `app/store.py` (tabel `invoices`)
> **Test** `test_11_invoice_stub` · **Golden set** belum
> Registry status: `05-TRACEABILITY.md` §2 · Aturan: `06-SDD-PROCESS.md`
> Ticket: `30-11-26-adopt-tickets/AT-06.md` (OCR per baris; basis `estimasi`/`perlu_dicek` jujur sekarang, `ocr` setelah model vision terdaftar)

## 1. Masalah & Sasaran
Nota supplier bahan (beras, ayam, sayur) masih dicatat manual → salah hitung dan sulit diaudit. Fitur ini mengekstrak foto nota ke data terstruktur (item, qty, harga), memvalidasi terhadap harga kontrak, lalu mengirim ke ERP + menghitung estimasi gizi per porsi bila item ter-mapping ke database bahan.

## 2. Cerita Pengguna
- Sebagai petugas gudang, saya memfoto nota dan data pembelian langsung masuk ERP.
- Sebagai finance, saya mendapat flag otomatis bila harga melebihi kontrak.

## 3. Fungsional & Acceptance Criteria (ringkas; detail di AT-06)

**Dipisah dari AT-06 (skema per baris):**

- FR-0 (OCR per baris, AT-06): `POST /v1/invoices` menyimpan foto dengan `rows` (JSON) + `total_rp` + `basis` (`estimasi` / `perlu_dicek` / `ocr`) + `idempotency_key` (sudah ada; idempoten: key sama → baris sama). Skema per baris (aditif): `{nama, qty, unit, harga_satuan, total}`. `total_rp == sum(rows)` pada nota yang lolos (selisih 0). Bila model belum terdaftar, `rows=[]` + `basis:"estimasi"` (bukan 500). Detail: `30-11-26-adopt-tickets/AT-06.md` § Acceptance Criteria.
- FR-1: `POST /v1/invoices` (multipart `photo` + `sppg_id` + `supplier` opsional) → ekstrak JSON schema tetap:
  `{"supplier":str,"tanggal":"YYYY-MM-DD","items":[{"nama":str,"qty":number,"unit":"kg|liter|pcs|lainnya","harga_satuan":int_IDR,"total":int_IDR}],"mismatch":bool}`
  - Given nota berbahasa Indonesia "Beras 25 kg @ 12.500 = 312.500", When diproses (≤ **30 detik**), Then items berisi `{"nama":"Beras","qty":25,"unit":"kg","harga_satuan":12500,"total":312500}` — titik ribuan DIPARSE ke integer IDR tanpa titik.
  - Given nota 5 baris item, Then ≥ **4/5** baris `exact-match` (qty+unit+harga+total) pada golden set 30 nota; angka OCR tidak boleh meleset (`±0`), bila ragu → field `null` + `mismatch:true`, jangan menebak.
  - Given foto bukan nota (pemandangan), Then **422** `{"error":"not_an_invoice"}`.
- FR-2: Validasi harga vs kontrak: `harga_satuan` > harga kontrak → `flag: "harga_melebihi_kontrak"` pada baris terkait (kode 200, flag dalam body).
- FR-3: Estimasi gizi per porsi bila item ter-mapping ke tabel bahan (D4/D11 RESOLVED 2026-11-30: `tkpi.csv` resmi): hasil `estimasi_gizi_per_porsi` opsional dengan `basis:"hitung"`; bila item tidak punya padanan TKPI → field tidak dikirim.
- FR-4: Ekspor ke ERP: webhook HMAC (P3) berisi JSON final + endpoint `GET /v1/invoices/{id}.csv`.

## 4. Data Model
`invoices(id, sppg_id, supplier, tanggal date, photo_uri, items jsonb, mismatch bool, flags jsonb, estimasi_gizi jsonb null, exported_at timestamptz null)`

## 5. Antarmuka
- `POST /v1/invoices` (201/413/415/422) · `GET /v1/invoices/{id}` · `GET /v1/invoices/{id}.csv` (delimiter koma, encoding UTF-8).

## 6. Pemetaan provider gateway (ADR-0010)
Object Storage (foto nota, retensi 30 hari) · Serverless Inference vision (OCR) + chat (strukturisasi) · Managed PostgreSQL.

## 7. Non-Goals
- Faktur pajak multi-halaman. Pembayaran/transfer dana. Prediksi harga bahan.

## 8. Open Question
- `D4` **RESOLVED 2026-11-30**: database komposisi bahan = `tkpi.csv` TKPI 2017 terverifikasi (1.146/1.146 kode vs PDF resmi). `OPEN-QUESTION (D10)` (baru): daftar supplier resmi & harga kontrak per SPPG — sumber data kontrak (asumsi sementara: tabel manual `supplier_contracts`).

## 9. Verifikasi
Golden set 30 nota asli: ≥ 85% field exact-match per nota; 5 kasus angka desimal ("12.500") → `12500` **100% benar**; uji foto non-nota → 422; uji webhook ekspor dengan signature valid → 202.

## 10. Pecahan Tugas
- [ ] Endpoint upload + validasi (format, ukuran 8 MB, deteksi "bukan nota")
- [ ] Prompt OCR → schema JSON items (parser angka IDR)
- [ ] Tabel `supplier_contracts` + cek flag harga
- [ ] Mapping ke tabel bahan + estimasi gizi (opsional, D4)
- [ ] Webhook ekspor ERP (HMAC) + ekspor CSV
- [ ] Golden set 30 nota + skrip exact-match
