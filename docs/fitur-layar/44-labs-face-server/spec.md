# SPEC — Layar 44 — Labs Face recognition server (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-44` |
| Feature ID | face_login_server (LOCKED) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | — |
| Tujuan akhir | Dokumen PENOLAKAN: menunjukkan bahwa face recognition di server untuk login dilarang, dengan alasan yang tertera, dan mengarahkan ke passkey perangkat (layar 43). |

## 1. Kondisi akhir yang diharapkan

Kartu terkunci: ikon lock, judul 'Face recognition server', chip danger 'LOCKED · P4'. Teks penolakan: 'Ditolak: butuh DPIA/consent, liveness, dan template biometrik. Pakai passkey perangkat (ADR-0007).' Tidak ada switch; tidak ada demo yang bisa diaktifkan, apa pun toggle di layar 30. Catatan merah di atas: 'LOCKED · tidak bisa di-flag.'

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-44; `data-flag-card='face_login_server'` dengan class `locked`; `renderFlags()` me-label LOCKED tanpa toggle (`mockup/app.js:805-810`: `locked={face_login_server:1,alt_provider:1}`).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `LOCKED — tanpa endpoint (P4)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `LOCKED` |
| Kontrak keamanan | tanpa auth: P4 melarang face recognition di server |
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
