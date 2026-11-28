# SPEC — Layar 10 — Retake (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-10` |
| Feature ID | D02 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kru dapur |
| Tujuan akhir | Kru dapur memperbaiki foto yang gagal precheck tanpa kehilangan konteks, dengan SATU tindakan konkret per alasan. |

## 1. Kondisi akhir yang diharapkan

Layar menampilkan foto sebelumnya yang gagal + alasan precheck (blur/gelap/resolusi) + panduan satu tindakan konkret (mis. blur -> 'Dekatkan kamera 30 cm, kunci fokus ke sisa makanan, ambil ulang saat ikon fokus hijau.'). Tombol utama 'Ambil ulang' 64 px. Tidak ada panggilan model di layar ini.

## 2. Titik awal (mockup sementara)

`mockup/app.js:470-479`. Select `retake-alasan-sel` + teks `retake-guide`. Keras: 'vision.calls == 0'.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (precheck lokal, tanpa model; vision.calls == 0)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | precheck tanpa model (vision.calls==0) |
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
