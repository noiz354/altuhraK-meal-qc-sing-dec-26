# SPEC — Layar 09 — QC foto (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-09` |
| Feature ID | F01 (BUILD) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kru dapur |
| Tujuan akhir | Kru dapur mengirim foto talam dan menerima verdict (PASS/WARN/FAIL) + confidence + evidence + model + prompt_version + kalimat advisory — satu-satunya jalur backend nyata yang terhubung ke tampilan. |

## 1. Kondisi akhir yang diharapkan

Kru memilih foto lokal atau mengambil foto. Jika API terkonfigurasi: POST /v1/qc/photos -> verdict tampil dalam < 20 detik. Jika blur/gelap: precheck menolak TANPA memanggil model; chip WARN 'Foto perlu diulang' + alasan spesifik (blur/gelap) + satu tindakan konkret. Jika foto valid: chip verdict + confidence + evidence list + model + prompt_version + strip advisory verbatim: 'Hasil AI bersifat advisory. Verifikasi petugas sebelum dipakai.' Jika API tidak terkonfigurasi: mode simulasi 900 ms dengan data contoh + chip 'Mode simulasi'.

## 2. Titik awal (mockup sementara)

`mockup/index.html:349-388`; `mockup/app.js:378-469` (blok `// Sambungan API`). Jalur nyata memakai `MealQC.postPhoto` (api-client.js). Overlay badge 'Q4 · 31%' (simulasi).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/qc/photos (implemented)`
- `POST /v1/batches/{batch_id}/evidence`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + rate limit upload 30/menit |
| Path utama | `/v1/qc/photos` |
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
