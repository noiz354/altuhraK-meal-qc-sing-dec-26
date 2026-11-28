# SPEC — Layar 40 — Labs Live pantau dapur (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-40` |
| Feature ID | F11 (live_monitor) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kitchen Owner |
| Tujuan akhir | Owner melihat dapur selama jam masak via snapshot adaptif T1 (bukan WebRTC). Frame hanya pemantauan — bukan bukti QC. |

## 1. Kondisi akhir yang diharapkan

Dua baris rung simulasi: L2 (640x480, tiap 20 dtk, 72 KB) dan L1 (480x360, tiap 20 dtk, 34 KB), badge info 'Simulasi'. Kartu D05 frame 4:3, chip L2, teks: 'Pemantauan — bukan bukti QC. monitoring_only, tidak pernah auto (I11).' Tombol 'Lihat langsung · 60 dtk' dan 'Analisis frame ini'. Tanpa kamera nyata. Toast: 'Live — tanpa kamera nyata'.

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-40; kartu Lab `live_monitor`; `data-lab-toast`. Rung dari `scripts/measure_live_frame_sizes.py` (20 kasus, 5/5 rung OK).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `GET /v1/qc/live/policy (planned)`
- `GET /v1/qc/live/frames (planned)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth + policy rung; frame bukan bukti QC (I11 gate) |
| Path utama | `/v1/qc/live/policy` |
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
