# SPEC — Layar 15 — Onboarding sekolah (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-15` |
| Feature ID | SC06 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin / petugas pendataan |
| Tujuan akhir | Admin mendaftarkan sekolah dengan bukti foto 4 slot (bangunan, depan, kantin, operator). Tidak ada field KTP/SIM (K2). |

## 1. Kondisi akhir yang diharapkan

4 slot foto dalam grid. Setiap slot: thumbnail atau 'Belum ada' + tombol kamera 44 px. Indikator kelengkapan: mis. 'Lengkapi 4 slot foto — foto operator belum ada.' Tombol 'Verifikasi sekolah' disabled sampai 4 terisi; setelah 4 terisi, aktif. Klik verifikasi -> chip 'Terverifikasi', audit +1. Tidak ada field KTP/SIM di DOM.

## 2. Titik awal (mockup sementara)

`mockup/app.js:580-600`. Slots `slots`, alasan `verif-alasan`, tombol `btn-verif-sekolah` (disabled), chip `verif-chip`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/onboarding/schools`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/onboarding/schools` |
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
