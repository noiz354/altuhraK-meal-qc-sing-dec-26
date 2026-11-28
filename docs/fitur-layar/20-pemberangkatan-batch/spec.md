# SPEC — Layar 20 — Pemberangkatan batch (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-20` |
| Feature ID | Admin |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kru SPPG |
| Tujuan akhir | Kru SPPG memberangkatkan satu batch: status berubah 'siap-kirim' -> 'dikirim' dengan menulis event pertama ke audit (awal siklus ompreng). |

## 1. Kondisi akhir yang diharapkan

Kartu batch: ID (mis. MBG-2026-11-28-C), sekolah, status badge 'siap-kirim'. Klik 'Berangkat — status dikirim': status menjadi 'dikirim', chip 'Terkirim · audit tertulis' muncul, audit +1 ('Batch berangkat: MBG-2026-11-28-C'). Batch ini yang nantinya muncul sebagai item 'dikirim' di layar 04.

## 2. Titik awal (mockup sementara)

`mockup/app.js:693-707`. Elem `batch-id`, `batch-sekolah`, `batch-status`, `batch-chip`. Data `DEMO.batchKirim`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches + POST /v1/batches/{batch_id}/transitions`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key |
| Path utama | `/v1/batches` |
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
