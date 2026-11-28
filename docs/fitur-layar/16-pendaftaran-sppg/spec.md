# SPEC — Layar 16 — Pendaftaran SPPG (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-16` |
| Feature ID | Admin |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin SPPG |
| Tujuan akhir | Admin mendaftarkan dapur SPPG dengan kapasitas harian, sehingga ada entitas dapur yang bisa menerima jatah pasok. |

## 1. Kondisi akhir yang diharapkan

Form: Nama dapur (mis. 'SPPG Kebayoran'), Alamat, Kapasitas/hari (mis. 500). Klik 'Daftarkan': chip 'Status: terdaftar' muncul, audit +1 ('SPPG terdaftar: ...'). Validasi: kapasitas kosong/<=0 -> toast error, tidak tersimpan.

## 2. Titik awal (mockup sementara)

`mockup/app.js:621-631`. Field `sppg-nama`, `sppg-alamat`, `sppg-kapasitas`; chip `sppg-chip`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/sppg (implemented)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/sppg` |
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
