# SPEC — Layar 41 — Labs Voice note (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-41` |
| Feature ID | F03 FR-1 (voice_note) |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Kru dapur / guru |
| Tujuan akhir | Kru dapur merekam laporan lisan (maks 120 dtk, WAV 16 kHz mono) yang disimpan ke antrean lokal dan — jika API terkonfigurasi dan flag ON — dikirim nyata ke `POST /v1/kitchen-logs/voice`. |

## 1. Kondisi akhir yang diharapkan

Klik 'Buka perekam suara' -> sheet perekam (timer 0:00, tombol Mulai rekam / Simpan ke antrean). Klik Mulai: timer berjalan 1 dtk; jika izin mikrofon diberikan -> 'Merekam suara nyata... (maks 120 dtk)'; jika ditolak -> 'Merekam (simulasi lokal) — mikrofon tidak tersedia/ditolak.' Klik Simpan: selalu masuk antrean lokal ('Voice note masuk antrean lokal'), audit +1. Jika API terkonfigurasi + flag ON + audio Blob ada: POST nyata -> 'F03 nyata: <kategori> · gate <gate> · transkrip: ...'; jika gagal -> pesan error + antrean tetap tersimpan.

## 2. Titik awal (mockup sementara)

`mockup/app.js:832-` (`labRecStart`, `labRecStop`, `openLabRec`). Sheet: `lab-rec-time`, `lab-rec-start`, `lab-rec-save`, `lab-rec-state`.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `POST /v1/kitchen-logs/voice (implemented)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | ApiKeyAuth upload 8MB/120dtk; STT provider terdaftar |
| Path utama | `/v1/kitchen-logs/voice` |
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
