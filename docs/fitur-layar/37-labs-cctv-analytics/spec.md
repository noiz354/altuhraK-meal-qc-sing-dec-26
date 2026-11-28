# SPEC — Layar 37 — Labs CCTV analytics (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-37` |
| Feature ID | cctv_analytics |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Owner (demo) |
| Tujuan akhir | Demo: tile kamera placeholder (Dapur 01, Dapur 02, Gudang, Loading). Tanpa rekaman nyata. |

## 1. Kondisi akhir yang diharapkan

Grid 4 tile kamera dengan ikon. Hint: 'Tanpa rekaman nyata; privasi P4 tetap berlaku. CCTV pendukung — bukti sah tetap foto + 2 tap. Rekaman tanpa audio.'

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-37; kartu Lab `cctv_analytics`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `GET /v1/qc/live/policy (planned)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth (tanpa skor kru — A10) |
| Path utama | `/v1/qc/live/policy` |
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
