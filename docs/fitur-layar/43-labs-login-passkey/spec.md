# SPEC — Layar 43 — Labs Login passkey (ekspektasi akhir)

| Hal | Isi |
|---|---|
| Layar | `#screen-43` |
| Feature ID | passkey_login |
| Status | **Final-state** (dokumen ekspektasi; mockup hanya titik awal) |
| Aktor | Staf dapur |
| Tujuan akhir | Staf dapur membuka kunci perangkat dengan Face ID/fingerprint (WebAuthn); template tidak pernah keluar perangkat. |

## 1. Kondisi akhir yang diharapkan

Kartu: ikon jari, teks 'Dapur · wajah/jari perangkat', badge ok 'Siap'. Klik 'Coba unlock (simulasi 0,9 dtk)' -> 'Membuka kunci…' lalu 900 ms kemudian -> 'Terbuka (simulasi 0,9 dtk).' Tanpa WebAuthn nyata. PIN fallback tetap ada di layar Dapur nyata (ADR-0007).

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-43; `#lab-pass-tap` -> `#lab-pass-msg`. SetTimeout 900 ms (simulasi).

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`. Status: `implemented` = backend shim sudah jalan;
`planned` = kontrak jadi, backend menyusul. Lihat `05-TRACEABILITY.md` §2.

- `— (flag passkey_login; WebAuthn client-side)`


## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `v1` |
| Kontrak keamanan | WebAuthn client-side (tanpa endpoint) |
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
