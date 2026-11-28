# SPEC — Layar 06 — Balikin ompreng (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-06` |
| Feature ID | SC03 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Guru |
| Tujuan akhir | Guru menutup siklus ompreng: menyerahkan ompreng balik ke SPPG. Selisih adalah temuan, bukan error yang memblokir. |

## 1. Kondisi akhir yang diharapkan

Guru mengisi 'Jumlah dibalikin' (mis. 115 dari diterima 118). Banner WARN menampilkan 'Selisih 3 ompreng' dengan penjelasan; status tetap bisa ditutup. Setelah serah: audit +1, chip 'Temuan: selisih tercatat' muncul, status masuk 'Dibalikin'.

## 2. Titik awal (mockup sementara)

`mockup/index.html:318-325`; handler di `mockup/app.js` (cari `btn-balik`). Selisih = diterima - dibalikin.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches/{batch_id}/transitions`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + Idempotency-Key |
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
