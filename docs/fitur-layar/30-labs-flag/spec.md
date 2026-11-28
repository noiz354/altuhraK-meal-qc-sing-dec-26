# SPEC — Layar 30 — Labs & flag (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-30` |
| Feature ID | Labs index |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Semua peran (demo) |
| Tujuan akhir | Indeks semua eksperimen Lab: 13 flag default OFF + 2 LOCKED. Toggle mengontrol apakah demo Lab tampil. Semua demo berlabel 'Eksperimen · data simulasi'. |

## 1. Kondisi akhir yang diharapkan

Daftar 13 kartu Lab, masing-masing: ikon, nama, deskripsi, switch toggle (data-flag-toggle), chip ON/OFF. Ketika ON: kartu demo di layar Lab terkait menjadi terlihat (hidden=false), chip ON hijau, toast 'Eksperimen aktif · data simulasi', audit +1 'Labs flag <key>: ON (simulasi, tanpa ubah batch)'. Reset demo mengembalikan semua OFF. 44/45 tidak punya switch — tampil sebagai chip LOCKED merah.

## 2. Titik awal (mockup sementara)

`mockup/app.js:808-831`. `FLAG_DEFAULTS` 13 key (semua false); `FLAG_KEY='mealqc.flags.v1'` (sama dengan `docs/inspiration/app.js`); `renderFlags()` + change handler.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (flag client-side, mealqc.flags.v1)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | flag client-side (mealqc.flags.v1) |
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
