# SPEC — Layar 27 — NL-to-SQL (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-27` |
| Feature ID | F07 (SPEC_ONLY) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Analyst / Owner |
| Tujuan akhir | User bertanya dalam bahasa manusia ('berapa sisa Q4 tanggal 27?') dan menerima tabel hasil dari query yang dibuat sistem — dengan SQL yang bisa diperiksa. |

## 1. Kondisi akhir yang diharapkan

Input pertanyaan + tombol. Hasil: baris SQL mono (`SELECT sisa_q4 FROM batch WHERE tanggal='2026-11-27' -- simulasi`) + baris hasil ('31% (simulasi) — belum ada DB nyata'). Audit +1. SQL selalu tampil sebelum hasil (bukan hanya hasil).

## 2. Titik awal (mockup sementara)

`mockup/app.js:797-804`. Input `nlq`, tabel `nlq-body`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (NL-to-SQL: tidak ada endpoint; simulasi saja)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth (simulasi; NL-to-SQL tanpa endpoint) |
| Path utama | `—` |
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
