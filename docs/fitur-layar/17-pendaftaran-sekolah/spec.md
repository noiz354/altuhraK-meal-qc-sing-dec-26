# SPEC — Layar 17 — Pendaftaran sekolah (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-17` |
| Feature ID | Admin |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin dinas |
| Tujuan akhir | Admin mendaftarkan sekolah + pilih SPPG pemasok + kuota porsi/hari sehingga ada penerima di rantai pasok. |

## 1. Kondisi akhir yang diharapkan

Form: Nama sekolah (mis. 'SDN 09 Remote'), SPPG pemasok (select dari SPPG yang sudah mendaftar), Kuota porsi/hari (mis. 180). Klik 'Daftarkan': chip 'Status: terdaftar', audit +1. Select SPPG selalu menampilkan daftar yang sudah terdaftar (dari layar 16).

## 2. Titik awal (mockup sementara)

`mockup/app.js:632-646`. Field `sek-nama`, `sek-sppg` (select dynamic), `sek-kuota`; chip `sek-chip`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/schools (implemented)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/schools` |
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
