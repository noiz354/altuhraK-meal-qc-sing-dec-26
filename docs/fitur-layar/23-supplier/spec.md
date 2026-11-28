# SPEC — Layar 23 — Supplier (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-23` |
| Feature ID | Admin |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin SPPG |
| Tujuan akhir | Admin melihat daftar supplier (nama, bahan, nota terakhir) dan menilai mereka (bersih / tidak membuat keracunan) — evaluasi berbasis bukti, bukan janji lisan. |

## 1. Kondisi akhir yang diharapkan

Tabel: Supplier | Bahan | Nota terakhir | Aksi (Evaluasi). Klik Evaluasi: status baris berubah (bersih / bermasalah) dengan hint status; audit +1. Data dari `DEMO.supplierList` (mis. Supplier A, bahan ayam, nota terakhir 2026-11-25).

## 2. Titik awal (mockup sementara)

`mockup/app.js:735-748`. Tabel `supplier-body`, hint `supplier-eval`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (evaluasi supplier: nota + evidence; belum endpoint supplier list)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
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
