# SPEC — Layar 39 — Labs Dapur 3D (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-39` |
| Feature ID | kitchen3d |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Owner / kru dapur (demo) |
| Tujuan akhir | Demo: denah 3D dapur 6 zona (Penerimaan, Penyimpanan, Persiapan, Masak, Plating, Pengiriman). Hanya Pengiriman punya data; sisanya geometri fiktif. |

## 1. Kondisi akhir yang diharapkan

Grid 6 zona; zona Pengiriman berlabel 'ada data' (class on). Tombol 'Buka denah 3D (simulasi)' -> pesan: 'Denah 3D simulasi dibuka di Labs — geometri fiktif, hanya Pengiriman berdata.' Seret memutar, klik zona. Tanpa WebGL di mockup (three.js nyata ada di `docs/inspiration/kitchen-3d.js` — lazy-load).

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-39; `#lab-k3d-open` -> `#lab-k3d-msg`. Zona nyata: `docs/inspiration/kitchen-3d.js` (6 zona).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (flag kitchen3d; three.js client-side)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | flag kitchen3d (three.js client-side) |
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
