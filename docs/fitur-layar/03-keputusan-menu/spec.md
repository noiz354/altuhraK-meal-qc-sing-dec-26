# SPEC — Layar 03 — Keputusan menu (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-03` |
| Feature ID | F05 |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kitchen Owner |
| Tujuan akhir | Owner membandingkan usulan menu dengan sisa tercatat dan opsi food bank, lalu menetapkan rencana menu 2 mingguan. |

## 1. Kondisi akhir yang diharapkan

Tabel perbandingan 2 usulan: nama, biaya per porsi (Rp 9.200 vs Rp 9.500), rata-rata sisa 7 hari (43% vs 49% contoh), kalori/protein/budget. Chart batang terurut menurun dengan label nilai di batang (bukan hanya warna). Setelah 'Tetapkan rencana': audit +1, chip muncul, rencana tersimpan sebagai `menu_plan` 10 hari (day 1-10). Gizi dihitung dari CSV resmi (D4 RESOLVED 2026-11-30); bila item tidak punya padanan TKPI: respons tetap 200 dengan `basis: estimasi` + label "tidak lengkap", bukan angka final.

## 2. Titik awal (mockup sementara)

`mockup/app.js:221-258` — `renderMenu()`, `renderMenuBars()`, `doTetapkan()`. Data `DEMO.menuUsulan` (3 item: A/B/C), `DEMO.foodBank`. Sheet konfirmasi sebelum simpan.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/batches/{batch_id}/menu-plan`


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
