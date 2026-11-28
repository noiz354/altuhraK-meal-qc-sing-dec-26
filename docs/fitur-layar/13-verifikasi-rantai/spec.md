# SPEC — Layar 13 — Verifikasi rantai (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-13` |
| Feature ID | A02 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Auditor |
| Tujuan akhir | Auditor membuktikan tidak ada baris audit yang diubah, dengan hash chain (mendeteksi perubahan, bukan mencegahnya). |

## 1. Kondisi akhir yang diharapkan

Layar menampilkan tabel event: baris, record_id, hash (mono dipotong), prev_hash. Dua tombol scenario: 'Rantai utuh' (8 baris) vs 'Rantai putus (baris 5)'. Klik 'Verifikasi ulang': chip PASS 'Rantai utuh (8 baris)' atau chip FAIL 'Rantai terputus di baris <id>' dengan baris yang rusak ditandai di tabel. Klaim 'tamper-proof' DILARANG — teks layar: 'mendeteksi, bukan tamper-proof'.

## 2. Titik awal (mockup sementara)

`mockup/app.js:533-558`. State `S.chain`, hasil `verify-result`, tabel `chain-body`. Isi rantai dari `DEMO.rantaiPutus` (putus di baris 5).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `GET /v1/batches/{batch_id}/audit (implemented)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth (hash tidak bisa diubah; trigger sqlite) |
| Path utama | `/v1/batches/{batch_id}/audit` |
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
