# Owner — Web Dapur (Desktop/Tablet)

Status: **Spec** · Aktor: Kitchen Owner (`docs/01-PRODUCT-SPEC.md:29`).
Perangkat: desktop + tablet. Hero flow: audit sisa → triase sinyal → keputusan
(`docs/01-PRODUCT-SPEC.md:41-49`, `docs/03-ARCHITECTURE-SPEC.md:30`).

## Layar (AC di `design-system/01-FITUR-DAN-LAYAR.md`)

| Layar | Tujuan | AC lulus |
|---|---|---|
| O01 Audit sisa Q1–Q4 | Sebaran sisa per kuadran per batch | 4 kartu bukti, chip status, strip advisory |
| O02 Triase sinyal | Gabung voice note + klip + laporan sekolah | Urgensi CRITICAL→WARN→INFO, sumber terlihat |
| O03 Keputusan menu | Revisi menu / alihkan sisa / insiden | Konfirmasi 2-tap, jeda audit tertulis |

## Endpoint yang dipakai

`GET /v1/batches`, `GET/PUT /v1/batches/{id}/waste`, `POST /v1/batches/{id}/signals`,
`POST /v1/batches/{id}/menu-plan`, `POST /v1/batches/{id}/redistribute`,
`POST /v1/batches/{id}/incidents`, `POST /v1/copilot/ask`,
`POST /v1/platform/eval/ragas`, `POST /v1/platform/router/classify`.

## Tech stack (folder ini)

| Lapisan | Pilih | Alasan |
|---|---|---|
| Framework | **React 19 + Vite** (SPA, tanpa SSR) | Bundle statis ringan; tech-stack §5 skor 5 |
| PWA | `vite-plugin-pwa` (manifest + Workbox precache) | Offline shell; runtime cache evidence |
| State | TanStack Query (server cache) + Zustand (UI state) | Cache 30/60s selaras `CACHE_TTL_*` |
| Auth | `X-Api-Key` via header; login PIN/passkey perangkat (ADR-0007) | Kontrak API sekarang |
| UI | Token `00-MASTER.md` (`--primary #2563EB`, `--accent #EA580C`, Fira Sans/mono) | Hex mentah dilarang; status selalu teks+warna |
| Offline | Antrean tulis IndexedDB (Dexie) + `Idempotency-Key`; chip MENUNGGU SINKRON | `04-UX-SPEC.md:105` |

## Batasan

- Keputusan owner tidak boleh vonis otomatis dari AI: `needs_review` tetap bisa aksi
  dengan konfirmasi tambahan (P4/AC O01).
- Supersedes prototype statis `docs/inspiration/index.html#view-owner` (mock; scaffold
  screenshot `owner-desktop.png`).

## Lokasi referensi

- Aktor + MVP: `docs/01-PRODUCT-SPEC.md:22-39`
- Layar + AC: `docs/design-system/01-FITUR-DAN-LAYAR.md:88-114` · `docs/04-UX-SPEC.md:60-88`
- Fitur: F05 PARTIAL (`specs/F05-menu-2mingguan-planner.md:3`), F02/F10 PARTIAL (`specs/F02:3`, `specs/F10:3`)
- Backend: `1584399 kitchen-qc/tests` 174 passed; endpoint di atas memakai `batch_id` root
