# SPEC — Layar 36 — Labs Portal medis (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-36` |
| Feature ID | medical_portal |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | RS/puskesmas (demo) |
| Tujuan akhir | Demo: tampilan kasus seed untuk RS/puskesmas (3 kasus: M-01 mual 3 siswa - Pantau, M-02 pusing 1 siswa - Seed, M-03 tanpa gejala - Tutup). |

## 1. Kondisi akhir yang diharapkan

3 baris kasus seed tampil (mock-row). Tidak ada data pasien nyata. Label 'Eksperimen · data simulasi'.

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-36; kartu Lab `medical_portal`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (flag medical_portal; tanpa endpoint)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | flag medical_portal |
| Path utama | `—` |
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
