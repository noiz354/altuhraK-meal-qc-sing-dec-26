# SPEC — Layar 02 — Triase sinyal (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-02` |
| Feature ID | F08 (triage) + F03 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kitchen Owner |
| Tujuan akhir | Owner menerima sinyal dari banyak sumber (voice note chef, klip, laporan guru, sistem) sebagai satu antrean berprioritas, lalu mengonfirmasi tindak lanjut via 2-tap. |

## 1. Kondisi akhir yang diharapkan

Daftar sinyal terurut CRITICAL -> WARN -> INFO. Setiap baris menampilkan judul, sumber, jam. Tombol utama 'Tindak lanjut' / 'Tap lagi untuk konfirmasi' / 'Selesai'. Filter chip: semua, kritis, peringatan, info. Setelah konfirmasi via sheet: status jadi 'Selesai', baris pindah ke bawah (is-done), audit +1 'Sinyal ditindaklanjuti: ...', jumlah kritis berkurang.

## 2. Titik awal (mockup sementara)

`mockup/app.js:177-219` — `renderSinyal()`, `doFollowUp()`. Urutan sort: `order{critical:0,warn:1,info:2}`. State: `S.sinyal`. Sheet konfirmasi 2 langkah.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches/{batch_id}/signals`
- `GET /v1/batches/{batch_id}/signals`
- `POST /v1/batches/{batch_id}/signals/{signal_id}/follow-up`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/batches/{batch_id}/signals` |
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
