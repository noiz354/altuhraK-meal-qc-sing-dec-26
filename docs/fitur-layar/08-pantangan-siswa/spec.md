# SPEC — Layar 08 — Pantangan siswa (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-08` |
| Feature ID | SC05 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Guru |
| Tujuan akhir | Guru mencatat kategori pantangan per siswa TANPA menyimpan nama (aturan P4) — hanya `siswa_ref` pseudonim, karena aplikasi tidak boleh menyimpan PII anak. |

## 1. Kondisi akhir yang diharapkan

Guru mengisi `siswa_ref` (4-6 alfanumerik, mis. A7F2) + kategori (non-halal / halal+vegan / alergi). Setelah Tambah: baris tampil dengan chip kategori. Jika alergi: catatan 'Wajib dicek sebelum distribusi' tampil. TIDAK ADA field nama di mana pun di layar. Empty state: 'Belum ada pantangan.'

## 2. Titik awal (mockup sementara)

`mockup/app.js:358-377`. Tabel `pant-body`, pesan `pant-msg`, empty `pant-empty`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/pantangan`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth (P4: siswa_ref tanpa nama) |
| Path utama | `/v1/pantangan` |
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
