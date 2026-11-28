# SPEC — Layar 19 — Jadwal mingguan (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-19` |
| Feature ID | Admin |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin SPPG |
| Tujuan akhir | Admin menjadwalkan menu baseline + jumlah porsi per hari selama 1 minggu, sehingga batch yang dikirim punya rencana pangkal. |

## 1. Kondisi akhir yang diharapkan

Tabel 7 hari: 3 hari terisi (menu + porsi + status Scheduled), 4 hari kosong = state kosong (bukan error). Form tambah: Hari (select 7 hari) + Menu (input) + Porsi (input). Klik 'Jadwalkan 1 hari': baris baru terisi, audit +1. Baseline menu tampil di hint ('Baseline: Nasi ayam').

## 2. Titik awal (mockup sementara)

`mockup/app.js:670-692`. Tabel `jadwal-body`; form `jadwal-hari`, `jadwal-menu`, `jadwal-porsi`; hint `baseline-menu` dari `DEMO.menuBaseline`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (jadwal mingguan: belum endpoint; tersimpan bersama menu plan)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/batches/{batch_id}/menu-plan` |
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
