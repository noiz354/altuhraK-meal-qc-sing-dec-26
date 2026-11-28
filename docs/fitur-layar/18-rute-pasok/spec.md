# SPEC — Layar 18 — Rute pasok (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-18` |
| Feature ID | Admin |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin SPPG |
| Tujuan akhir | Admin menetapkan peta relasi SPPG -> supplier -> sekolah (penerima), mengubah 'jatah supply' menjadi relasi tercatat. |

## 1. Kondisi akhir yang diharapkan

User memilih pemasok (select supplier) lalu mencentang sekolah-sekolah penerima dalam daftar. Klik 'Simpan rute': chip 'Rute tersimpan', audit +1 ('Rute tersimpan: 2 sekolah'). Jika tidak ada sekolah dicentang: toast 'Pilih minimal 1 sekolah'.

## 2. Titik awal (mockup sementara)

`mockup/app.js:647-669`. Select `rute-supplier`, checklist `rute-sekolah-list`, chip `rute-chip`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (rute: subset createSchool + jadwal; belum endpoint rute)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/schools (subset)` |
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
