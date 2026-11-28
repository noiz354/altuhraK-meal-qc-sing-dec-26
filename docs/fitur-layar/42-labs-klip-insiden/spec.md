# SPEC — Layar 42 — Labs Klip insiden (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-42` |
| Feature ID | incident_clip |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kru dapur |
| Tujuan akhir | Kru dapur merekam klip bukti insiden maks 30 dtk (16:9), disimpan sebagai bukti mentah untuk ditinjau manusia — tanpa analisis AI. |

## 1. Kondisi akhir yang diharapkan

Klik 'Buka perekam klip' -> sheet perekam klip (timer 0:00 / 0:30). Simpan: 'Klip masuk antrean lokal', audit +1. Hint selalu tampil: 'Video bukan bukti keracunan/gizi. Disimpan sebagai bukti mentah untuk ditinjau manusia.' Tidak ada analisis AI atas klip.

## 2. Titik awal (mockup sementara)

`mockup/app.js` `openLabRec('klip')`; `#lab-clip-open`. Klip nyata di `docs/inspiration/media-capture.js` (MediaRecorder, WebM <= 30 dtk, IndexedDB).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches/{batch_id}/evidence (kind=photo|voice)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key |
| Path utama | `/v1/batches/{batch_id}/evidence` |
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
