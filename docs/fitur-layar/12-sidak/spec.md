# SPEC — Layar 12 — Sidak (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-12` |
| Feature ID | A01 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Auditor (dinas / swasta) |
| Tujuan akhir | Auditor menjalankan inspeksi mendadak dengan stratifikasi eksplisit (terlalu bagus / prioritas / acak) sehingga alasan sekolah dipilih bisa dijelaskan. |

## 1. Kondisi akhir yang diharapkan

Layar menampilkan 3 karturadio terstratifikasi: SDN 05 prioritas (Q4 rendah 3 hari, sisa 31%), SDN 02 terlalu bagus (konsisten tinggi 14 hari), SMPN 41 acak (kontrol). Setelah pilih: blok 'Alasan stratifikasi' tampil eksplisit (mis. 'SDN 05 dipilih karena Q4 di bawah 35% tiga hari berturut.'). Checklist 8 poin bisa dicentang. 'Tutup inspeksi' -> chip 'Inspeksi ditutup', audit +1.

## 2. Titik awal (mockup sementara)

`mockup/app.js:509-532`. Kartu `sidak-cards`, alasan `sidak-alasan`, list `sidak-list`, chip `sidak-chip`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/inspection`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth |
| Path utama | `/v1/inspection` |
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
