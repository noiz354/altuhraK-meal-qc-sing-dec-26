# SPEC — Layar 33 — Labs Pencairan supplier (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-33` |
| Feature ID | supplier_payout |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Admin SPPG (demo) |
| Tujuan akhir | Demo: simulasikan pencairan saldo supplier UMKM. TIDAK ADA uang nyata yang berpindah. |

## 1. Kondisi akhir yang diharapkan

Kartu saldo + tombol 'Cairkan (simulasi)' -> toast 'Pencairan simulasi · tidak ada uang berpindah'. Saldo tidak berubah (simulasi).

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-33; handler `data-lab-toast`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (flag supplier_payout; payout nyata dilarang)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | flag supplier_payout (payout nyata dilarang) |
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
