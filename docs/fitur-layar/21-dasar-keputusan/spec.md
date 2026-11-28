# SPEC — Layar 21 — Dasar keputusan (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-21` |
| Feature ID | F05 (evidence) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kitchen Owner |
| Tujuan akhir | Owner melihat BAHAN keputusan menu (sisa 7 hari per menu + keluhan + biaya) di samping usulan — keputusan tidak boleh diambil buta. |

## 1. Kondisi akhir yang diharapkan

Dua kolom berdampingan: Menu A (sisa 7 hari mono: 55, 52, 48, 44, 41, 37, 31; keluhan: 'lauk asin'; Rp 9.200/porsi) dan Menu B (sisa: 55, 53, 50, 48, 46, 44, 42; Rp 9.500/porsi). Kolom B tidak punya keluhan terkait. Angka mono rata kanan. Tidak ada tombol aksi di layar ini — ini layar baca.

## 2. Titik awal (mockup sementara)

`mockup/app.js:708-716`. Elemen `dasar-a`, `dasar-b` dari `DEMO.menuUsulan`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `GET /v1/batches/{batch_id}/waste + GET /v1/batches/{batch_id}/menu-plan`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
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
