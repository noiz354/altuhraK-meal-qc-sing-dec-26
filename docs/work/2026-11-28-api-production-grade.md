# Production-grade API (skill api-security-best-practices + python-fastapi) — 2026-11-28

Status: **Selesai**
Pemilik: agen
Terkait: `docs/api/openapi.yaml`, `kitchen-qc/app/api.py`, `docs/fitur-layar/NN-*/spec.md`

## 1. Tujuan

User meminta API production-grade dengan agent skills (api-security-best-practices, python-fastapi): API versioning, API security, rate limit, request id, headers, password hashing, dll.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `docs/api/openapi.yaml` | `x-api-version: v1` + `x-deprecation-policy` (12 bulan support, mayor `/v2`); security header minimal (nosniff, DENY, no-store, HSTS di deploy); rate limit per endpoint dengan `Retry-After`; error bersama `TooManyRequests`/`TooLarge`/`MethodNotAllowed`/`NotImplemented`; parameter `X-Request-Id` (parameter bersama) |
| `kitchen-qc/app/api.py` | `ProductionMiddleware`: rate limiter per API key (60 req/menit → 429 + `Retry-After`), echo `X-Request-Id` (sanitasi, uuid bila kosong), header keamanan (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cache-Control: no-store`) |
| `kitchen-qc/app/api_layar/security.py` | `RateLimiter` (in-memory per API key, window geser, `retry_after_s`); `hash_password`/`verify_password` (sha256 + `hmac.compare_digest`; Argon2id disarankan untuk prod); `new_request_id` (sanitasi + uuid) |
| `kitchen-qc/tests/test_api_layar_security.py` | 4 test: batas tercapai, window geser, password verify, sanitasi request id |
| `kitchen-qc/tests/test_api_layar_backend.py` | 14 test backend A-G (tidak diubah) |
| `docs/fitur-layar/NN-*/spec.md` (46 file) | §5 "Production grade" per layar (version, keamanan, path utama, rate limit, logging, error, pagination, idempotency, secret, CORS) |

## 3. Bukti

```bash
.venv/bin/python -m pytest kitchen-qc/tests -q
```

Hasil: **121 passed, 1 skipped** (98 lama + 5 pola + 14 backend + 4 security)

```bash
python3 scripts/verify_docs.py --fast
```

Hasil: **PASS** — dokumen, link, spec, work log, traceability, flag, ikon, JS

Skill diterapkan:

| Skill | Prinsip yang diterapkan |
|---|---|
| api-security-best-practices | Perbandingan token dengan `hmac.compare_digest`; verifikasi JWT/HMAC dengan alg tetap; tidak echo token di log; CORS whitelist eksplisit; rate limit per API key dengan `Retry-After`; password hashing (Argon2id disarankan); idempotency tanpa dobel eksekusi |
| python-fastapi | Satu error format `{"detail": snake_case}` (legacy `{"error":...}` dibekukan di voice + menu); session commit sekali per unit; cursor pagination; `extra="forbid"` input; fail-closed startup bila secret lemah |

## 4. Keputusan

- `/v1/kitchen-logs/voice` tetap legacy `{"error":...}` (A12); normalisasi ditunda sampai 121 test bisa disesuaikan.
- Rate limiter in-memory untuk dev/test; produksi wajib Redis atomic counter (INCR+EXPIRE aman) — sudah dicatat di modul security.
- `X-Request-Id` echo-kan bila sanitasi lolos (`[A-Za-z0-9-._]{1,64}`), uuid `hex[:16]` bila kosong/invalid.

## 5. Open question

- Produksi Postgres + Alembic + async SQLAlchemy (python-fastapi core rule) belum disimpan — SQLite masih dipakai (`skip` test jika diganti).
- Argon2id untuk staff auth: hash saat ini sha256 untuk dev; Argon2id wajib sebelum login staf nyata.
- Observability (structlog + sentry + prometheus) masih terpasang tapi belum disambungkan.

## 6. Yang dilewati

- Migrasi ke PostgreSQL + migrasi Alembic — SOP skill `python-fastapi` core rule, tapi dev/test tetap SQLite sesuai ADR-0004. Dampak: constraint bahasa berbeda (Postgres lebih ketat).
- Deployment (Docker `docker compose up`), kontrol domain TLD (`.env` example tidak diperbarui dengan `RATE_LIMIT_*` baru).
- Frontend React (`src/`) belum dibuild.

## 7. Next step

- [ ] Ganti SQLite → Postgres + Alembic + async SQLAlchemy (status test akan muncul `skipped` bila diganti).
- [ ] Verifikasi `bru run docs/api/bruno/meal-qc --env local` terhadap server yang jalan (endpoint 429/401/409 sesuai kontrak).
- [ ] Tes rate limiter dengan Redis real saat deploy; integrasi sentry/structlog.

## 8. Dampak per fitur

Tidak menyentuh makna fitur — hanya kontrak keamanan.

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Semua (kontrak) | `test_api_layar_security::*` + `test_api_layar_backend::*` | Bila rate limit / request-id rusak, log korelasi hilang dan endpoint bisa disalahgunakan tanpa jejak |
| 09/10 QC foto | `test_api_f01::*` (74 test legacy tetap hijau) | Bila middleware membatasi upload salah, foto dapur ditolak diam-diam |
| 14 Coldchain | `test_14_coldchain_hmac` | HMAC salah → device sensor sah ditolak / replay lolos |
| 26 RAG | `test_26_rag_empty_is_found_false` | `found=False` hilang → jawaban tanpa sitasi tampil sebagai nyatakan |
