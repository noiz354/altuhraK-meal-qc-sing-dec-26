# SPEC — Layar 04 — Terima ompreng (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-04` |
| Feature ID | SC01 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Guru / operator sekolah |
| Tujuan akhir | Guru menandai batch diterima dan mencatat jumlah ompreng yang diterima, dengan selisih dicatat sebagai temuan. |

## 1. Kondisi akhir yang diharapkan

Guru memilih batch 'MBG-2026-11-27-B · SDN 41', mengisi jumlah diterima (mis. 278 dari 310 dikirim). Status berubah diterima; selisih -32 tercatat sebagai chip WARN 'Temuan: selisih -32'. Tanpa sinyal: aksi tersimpan lokal, chip 'MENUNGGU SINKRON' muncul dalam 200 ms. Setelah sync: chip SINKRON.

## 2. Titik awal (mockup sementara)

`mockup/app.js:260-294` — `renderTerima()`, `updTerima()`, handler `terima-minus/plus`. Selisih = diterima - dikirim. Jika kosong: '—' dan chip hidden.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches/{batch_id}/transitions (A/B: idempotency + state machine)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key 60 req/min |
| Path utama | `/v1/batches/{batch_id}/transitions` |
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
