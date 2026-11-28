# SPEC — Layar 45 — Labs Provider alternatif (pensiun)

| Hal | Isi |
|---|---|
| Layar | `#screen-45` |
| Feature ID | alt_provider (RETIRED) |
| Status | **Pensiun** — bukan LOCKED; ganti provider kini konfigurasi registry |
| Aktor | Admin |
| Tujuan akhir | Menjelaskan bahwa mengganti provider dilakukan lewat Admin → Provider, bukan feature flag. Model lokal tetap dilarang. |

## 1. Kondisi akhir yang diharapkan

Kartu bertanda **RETIRED · P1**. Tidak ada switch yang mengaktifkan provider
dari layar ini. Tindakan nyata dilakukan di Admin → Provider: daftarkan
provider `google` atau `openai_compatible`, pilih model per kemampuan, lalu
jadikan default bila perlu.

## 2. Titik awal (mockup sementara)

`mockup/index.html` #screen-45; `data-flag-card='alt_provider'` tanpa toggle aktif.

## 4. API kontrak yang dipakai

Sumber: `docs/api/openapi.yaml`.

- `GET/POST /v1/providers`
- `PUT/DELETE /v1/providers/{provider_id}`
- `PUT /v1/providers/{provider_id}/default`
- `POST /v1/providers/{provider_id}/models`
- `POST /v1/providers/{provider_id}/test`

## 5. Production grade (dari agent skills)

| Hal | Nilai |
|---|---|
| API version | `implemented` |
| Kontrak keamanan | `X-Api-Key`; secret hanya nama env (`api_key_env`) |
| Path utama | `/v1/providers` |
| Rate limit | mengikuti middleware API |
| Logging | tanpa nilai API key/PII di log |
| Error | Satu format `{"detail": "<snake_case>"}` |
| Secret | Hanya dari env; registry tidak menyimpan nilai key |

## 3. Batasan konstitusi

- **P1** — inferensi hanya lewat provider gateway terdaftar (ADR-0010); model lokal hanya bila owner menyetujui (P1).
- **P4** — output AI advisory; tanpa PII/wajah siswa.
- **P5** — angka belum diputuskan -> label OPEN-QUESTION, bukan angka final.
