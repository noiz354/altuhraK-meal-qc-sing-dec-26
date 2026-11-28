# SPEC — Layar 14 — Alert + eskalasi (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-14` |
| Feature ID | X01 + F06 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Petugas -> Kepala SPPG -> Dinas |
| Tujuan akhir | Kegagalan (verdict FAIL, suhu di luar ambang, 3 laporan sekolah) tidak berhenti sebagai notifikasi yang diabaikan — harus ada ACK atau eskalasi bertingkat. |

## 1. Kondisi akhir yang diharapkan

Batch FAIL + 3 laporan tampil. Stepper 3 langkah: (1) Terkirim, (2) Menunggu ACK, (3) Eskalasi ke SPPG. Hitung mundur terlihat: 'Eskalasi dalam 8:00 bila tidak di-ACK' (8 menit = asumsi Q-UX1, bukan keputusan). Klik 'Konfirmasi — hentikan eskalasi': stepper berhenti di langkah 1, chip 'Eskalasi dihentikan' muncul, audit +1. Jika timer habis: level 2 terkirim ke Kepala SPPG; lalu level 3 ke Dinas.

## 2. Titik awal (mockup sementara)

`mockup/app.js:559-579`. Countdown asumsi 8 mnt (Q-UX1 OPEN). List laporan `alert-laporan`, stepper `stepper`, chip `eskalasi-chip`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/webhooks/coldchain (implemented)`
- `POST /v1/batches/{batch_id}/incidents`
- `POST /v1/batches/{batch_id}/incidents/{incident_id}/ack`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | HMAC-SHA256 + anti-replay 300 dtk; webhook: X-Signature + X-Timestamp |
| Path utama | `/v1/webhooks/coldchain` |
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
