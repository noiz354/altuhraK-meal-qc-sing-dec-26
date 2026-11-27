# SPEC — Layar 45 — Labs Provider alternatif (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-45` |
| Feature ID | alt_provider (LOCKED) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | — |
| Tujuan akhir | Dokumen PENOLAKAN: menunjukkan bahwa model/provider selain aivokey dilarang, dengan alasan yang tertera. Satu-satunya penyedia inferensi yang diizinkan adalah aivokey. |

## 1. Kondisi akhir yang diharapkan

Kartu terkunci: ikon lock, judul 'Provider alternatif', chip danger 'LOCKED · P1'. Teks penolakan: 'Tidak bisa diaktifkan lewat flag. Melanggar konstitusi P1; seluruh inferensi wajib aivokey (ADR-0008).' Tidak ada switch; tidak ada demo yang bisa diaktifkan.

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-45; `data-flag-card='alt_provider'` class `locked`; `renderFlags()` me-label LOCKED tanpa toggle.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `LOCKED — tanpa endpoint (P1, aivokey-only)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `LOCKED` |
| Kontrak keamanan | tanpa auth: P1 (aivokey-only) |
| Path utama | `—` |
| Rate limit | 60 req/menit per API key (middleware); upload 30/menit; `Retry-After` header |
| Logging | `X-Request-Id` (uuid) pada setiap respons, untuk korelasi log <-> client; tanpa token/PII di log |
| Error | Satu format `{"detail": "<snake_case>"}` (legacy `{"error":...}` hanya di voice F03 + menu) |
| Pagination | `limit` + cursor; fetch limit+1; tanpa `COUNT(*)` |
| Idempotency | Header `Idempotency-Key` diprioritaskan sebelum validasi transisi; replay tidak menggandakan |
| Secret | Hanya dari env; fail-closed di production (`KC_ENV=production`); perbandingan dengan `hmac.compare_digest` |
| CORS | Whitelist eksplisit dari `CORS_ORIGINS` (tidak `*` dengan kredensial) |

## 3. Batasan konstitusi

- **P1** — inferensi hanya aivokey (ADR-0008); model lokal dilarang.
- **P4** — output AI advisory; tanpa PII/wajah siswa.
- **P5** — angka belum diputuskan -> label OPEN-QUESTION, bukan angka final.
- Pola wajib: **A1** (sheet+aksi+sukses), **A3** (ringkasan dulu), **A4** (60/30/10) dari `04-UX-SPEC.md`.
