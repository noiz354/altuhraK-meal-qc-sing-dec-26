# SPEC — Layar 05 — Hitung sisa (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-05` |
| Feature ID | SC02 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Guru |
| Tujuan akhir | Guru mencatat sisa makanan per kuadran ompreng (Q1-Q4) sebagai persen, dengan total otomatis dan dukungan data parsial. |

## 1. Kondisi akhir yang diharapkan

Guru mengisi 4 input Q1-Q4. Total = jumlah (bukan rata-rata). 'Simpan lengkap' hanya aktif jika 4 terisi; 'Simpan parsial' selalu bisa. Jika hanya 1 kuadran terisi: chip 'Sampel < 4' tampil tapi simpan tetap boleh. Hasil tersimpan ke localStorage dan dapat dipulihkan setelah reload.

## 2. Titik awal (mockup sementara)

`mockup/app.js:296-317`; fungsi `updSisa()`. Lead: `sisa-q1..4`, validasi `filled < 4` -> chip peringatan.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `PUT /v1/batches/{batch_id}/waste`
- `GET /v1/batches/{batch_id}/waste`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + PUT idempoten |
| Path utama | `/v1/batches/{batch_id}/waste` |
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
