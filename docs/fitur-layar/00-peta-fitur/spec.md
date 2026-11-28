# SPEC — Layar 00 — Peta fitur (F01–F11 + Labs) (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-00` |
| Feature ID | Docs / nav |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Semua peran |
| Tujuan akhir | Peta navigasi jujur: menunjukkan status nyata tiap fitur (BUILD/PARTIAL/SPEC_ONLY/LAB/LOCKED) agar user tidak terkecoh mengira simulasi adalah fitur nyata. |

## 1. Kondisi akhir yang diharapkan

User membuka /peta dan melihat daftar F01–F11 dengan badge status yang benar (1 BUILD, 6 PARTIAL, 4 SPEC_ONLY) plus indeks Labs (13 flag, 2 LOCKED). Tidak ada angka palsu.

## 2. Titik awal (mockup sementara)

`mockup/index.html` `#screen-00` — daftar murni HTML + badge. Tidak ada API.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

— (peta navigasi, tanpa endpoint)


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth (health public, tanpa key) |
| Path utama | `/v1/health` |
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
