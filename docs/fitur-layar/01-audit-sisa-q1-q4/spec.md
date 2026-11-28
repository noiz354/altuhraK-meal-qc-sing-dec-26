# SPEC — Layar 01 — Audit sisa Q1–Q4 (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-01` |
| Feature ID | F01 + SC02 + F05 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kitchen Owner |
| Tujuan akhir | Owner melihat sebaran sisa ompreng per kuadran (Q1-Q4) untuk satu batch, lalu memutuskan revisi menu atau tidak — dengan bukti yang bisa ditelusur balik. |

## 1. Kondisi akhir yang diharapkan

Owner membuka batch, melihat 4 kartu kuadran (Q1 94%, Q2 81%, Q3 58%, Q4 31%), tren 7 hari, dan daftar keputusan menunggu. Klik 'Tandai perlu revisi' membuka sheet berisi keyakinan AI, bukti (3 hari data, catatan chef 'terlalu asin'), 3 opsi, dan kalimat wajib: 'Hasil AI bersifat advisory. Verifikasi petugas sebelum dipakai.' Setelah konfirmasi: KPI 'Keputusan menunggu' turun 1, tombol jadi 'Tercatat', dan jejak audit bertambah 1 baris 'Audit sisa: tandai perlu revisi (Q4)'.

## 2. Titik awal (mockup sementara)

`mockup/index.html:117-300`, `mockup/app.js:126-175`. Sheet existensi: `openSheet` + `openDecisionSheet` + `doRevisi` + `markDecisionDone`. Data di `localStorage mealqc.mockup.v1`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `GET /v1/batches/{batch_id}/waste`
- `POST /v1/batches/{batch_id}/menu-plan (planned)`
- `GET /v1/batches/{batch_id}/audit`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key (transisi) |
| Path utama | `/v1/batches/{batch_id}/transitions` |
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
