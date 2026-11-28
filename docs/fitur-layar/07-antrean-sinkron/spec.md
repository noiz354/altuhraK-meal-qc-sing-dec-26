# SPEC — Layar 07 — Antrean sinkron (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-07` |
| Feature ID | SC04 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Guru |
| Tujuan akhir | Guru melihat bukti yang belum terkirim dan mengirim ulang semuanya saat sinyal kembali, dengan retry bertahap dan idempotency anti-duplikat. |

## 1. Kondisi akhir yang diharapkan

Daftar antrean: tiap baris menunjukkan teks bukti, status (Menunggu sinkron/SINKRON/GAGAL), retry 1/2. Klik 'Sinkron semua': baris berubah satu per satu menjadi SINKRON; badge jumlah berkurang dengan pengumuman aria-live ('2 bukti menunggu'), bukan angka telanjang. Jika gagal 2x: chip GAGAL, tombol 'Coba lagi' per baris. Offline total: antrean tetap bisa ditambah.

## 2. Titik awal (mockup sementara)

`mockup/app.js:338-357`. State `S.queue` (2 item awal: 'Foto SDN 05 Q4', 'Voice note chef'). Kunci idempoten: `batch_id + jenis_bukti + hash` (tampil di hint).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches/{batch_id}/transitions (outbox IndexedDB, backoff 2/10/30s)`
- `PUT /v1/batches/{batch_id}/waste`
- `POST /v1/batches/{batch_id}/evidence`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key per retry + backoff 2/10/30s |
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
