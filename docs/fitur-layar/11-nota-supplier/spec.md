# SPEC — Layar 11 — Nota supplier (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-11` |
| Feature ID | F04 (SPEC_ONLY) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Supplier / petugas SPPG |
| Tujuan akhir | Mengubah foto nota tulis tangan menjadi baris terstruktur (nama, qty, satuan, harga) yang bisa dikoreksi per baris. Total tidak final sampai manusia konfirmasi. |

## 1. Kondisi akhir yang diharapkan

User memilih foto nota. Hasil OCR simulasi tampil sebagai tabel 5 baris (Beras 10 kg Rp 120.000; Ayam 5 kg Rp 180.000; ...). Setiap baris punya tombol Koreksi. Total = Rp [sum] dengan chip 'belum final — konfirmasi untuk final'. Klik 'Simpan koreksi' -> audit +1, baris tersimpan. Field dengan confidence rendah diberi label 'Perlu dicek' — disorot, tidak disembunyikan.

## 2. Titik awal (mockup sementara)

`mockup/app.js:480-508`. Tabel `nota-body`, total `nota-total`, tombol `btn-nota-tambah` / `btn-nota-simpan`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/invoices`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key (planned) |
| Path utama | `/v1/invoices` |
| Rate limit | 60 req/menit per API key (middleware); upload 30/menit; `Retry-After` header |
| Logging | `X-Request-Id` (uuid) pada setiap respons, untuk korelasi log <-> client; tanpa token/PII di log |
| Error | Satu format `{"detail": "<snake_case>"}` (legacy `{"error":...}` hanya di voice F03 + menu) |
| Pagination | `limit` + cursor; fetch limit+1; tanpa `COUNT(*)` |
| Idempotency | Header `Idempotency-Key` diprioritaskan sebelum validasi transisi; replay tidak menggandakan |
| Secret | Hanya dari env; fail-closed di production (`KC_ENV=production`); perbandingan dengan `hmac.compare_digest` |
| CORS | Whitelist eksplisit dari `CORS_ORIGINS` (tidak `*` dengan kredensial) |

## 3. Batasan konstitusi

- **P1** — inferensi hanya lewat provider gateway terdaftar (ADR-0010); model lokal hanya bila owner menyetujui (P1).
- **P4** — output AI advisory; tanpa PII/wajah siswa.
- **P5** — angka belum diputuskan -> label OPEN-QUESTION, bukan angka final.
- Pola wajib: **A1** (sheet+aksi+sukses), **A3** (ringkasan dulu), **A4** (60/30/10) dari `04-UX-SPEC.md`.
