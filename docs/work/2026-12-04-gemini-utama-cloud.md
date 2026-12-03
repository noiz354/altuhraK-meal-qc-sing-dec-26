# Work log — 2026-12-04 — Gemini utama + env ke Google Cloud

## Tujuan
1. `gemini-flash-lite-latest` jadi provider vision UTAMA (DeepSeek cadangan).
2. `GOOGLE_API_KEY` baru masuk Secret Manager + Cloud Run; model pensiun diganti.

## Perubahan kode (commit 57647b8, sudah push)
- `kitchen-qc/app/adapters/llm_vision.py`:
  - `GatewayVision.classify`: kupas blok kode markdown (```` ```json ````) +
    gabung `content` list-blok sebelum `json.loads`. Tanpa ini respons Gemini
    gagal parse → failover sia-sia ke DeepSeek (+27 detik).
  - `GatewayError`: `vision_gagal:{Tipe}:{potongan pesan max 120 char}` —
    bukan cuma nama tipe. Contoh: `vision_gagal:UnsupportedProtocol:Request
    URL is missing an 'http://'...`.
- `kitchen-qc/tests/test_vlm_deepseek.py`: 2 test regresi baru —
  `test_gemini_markdown_fence_terkupas`,
  `test_gateway_error_menyebut_detail_bukan_hanya_tipe`.
- UI owner: sidebar + command palette + keputusan Accordion + Sheet kanan
  (file `OwnerSidebar.tsx` baru; `App.tsx`, `Topbar.tsx`, `OwnerDashboard.tsx`,
  `WasteBatchDetailPanel.tsx`, `index.css`, `shadcn/data.tsx` diubah).

## Perubahan infra (commit 5c07f50, sudah push)
- `infra/terraform/gcp/variables.tf`: `var.google_api_key` baru (sensitive).
- `infra/terraform/gcp/secrets.tf`: `GOOGLE_API_KEY` + `OPENROUTER_KEY` masuk
  Secret Manager (dibaca via `providers.api_key_for()`, bukan `config.py`).
- `terraform.tfvars` (gitignored, TIDAK dicommit): `google_api_key` terisi dari
  `~/.config/meal-qc/secrets.env`; model pensiun `gemini-2.5-flash(-lite/-pro)`
  → alias `-latest` yang masih hidup; `VISION_MODEL=gemini-flash-lite-latest`.

## Perintah + hasil eksak
- `git push origin feat/at01-f05-menu-plans` → `b1180e1..57647b8`, lalu `..5c07f50`.
- `terraform apply -target=...secret...` → `Apply complete! 4 added`
  (`mealqc-google-api-key`, `mealqc-openrouter-key` + versi).
  Verifikasi isi: `gcloud secrets versions access latest --secret=mealqc-google-api-key`
  → prefix `AQ.Ab8...` cocok.
- `bash scripts/build-images.sh` → `Selesai` (digest api `sha256:3def...`).
- `terraform plan` (penuh): 5 add, 8 change, 1 destroy (= VM edge replace karena
  startup script berubah).
- Live lokal: `POST /v1/qc/photos` → `200 PASS 0.95 model=gemini-flash-lite-latest
  gate=auto` dalam 27 detik.
- Test: `test_vlm_deepseek.py + test_at08_vlm_advisory.py` → **12 passed**.

## Biaya per foto (kurs Rp16.500/$)
- DeepSeek v4.1 (utama lama): ~Rp0,00008.
- Gemini Flash Lite (utama sekarang): input ±1.250 token × $0,10/1M +
  output ±50 token × $0,40/1M = **±Rp2,40**.
- Test kecil 32×32: ~Rp0,20.

## Insiden / catatan
- `providers` kosong 3x (DB di-recreate): `POST /v1/qc/photos` → 502
  `vision_gagal:UnsupportedProtocol` (base_url kosong) — pesan detail baru
  langsung menunjuk penyebab. Provider didaftarkan ulang tiap kali.
- Pengukuran 3x: P1 12,6s 200 WARN (DeepSeek) → P2 150s timeout curl (502 di
  server) → P3 150s timeout (502). Penyebab: `classify()` sinkron blocking di
  `async def` mengunci worker; `/v1/health` ikut timeout. Belum diperbaiki
  (butuh `anyio.to_thread` + timeout eksplisit) — open.
- `GOOGLE_API_KEY` kosong di backend lama → failover Gemini dilewati
  (`resolve_all` skip key kosong) — by design; sudah terisi setelah restart.
- File owner masih modified belum dicommit (remodel belum terverifikasi).

## Dampak bila rusak
| Fitur | Test | Dampak bila rusak |
|---|---|---|
| VLM F01 (`GatewayVision.classify` + fence-strip) | `test_vlm_deepseek.py` (4 test), `test_at08_vlm_advisory.py` (8 test) | 502 / failover sia-sia +27 detik per foto |
| Secret cloud (`GOOGLE/OPENROUTER_KEY`) | `gcloud secrets versions access latest` prefix-check | Cloud Run crash-loop (secret tak terbaca) / vision 502 |
| Model cloud (`VISION_MODEL` dll) | test API langsung per model (OK/404/400) | model pensiun → 404 semua request vision/chat |
