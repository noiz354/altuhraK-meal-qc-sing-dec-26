# 2026-11-30-adopt-tickets — Rencana Tiket Iteratif Matrix C (Adopt × Meal QC)

Status: **Berjalan** · Pemilik: agen (sesi 2026-11-30)
Terkait: Matrix C (union Matrix A `adopt/*` × Matrix B F01–F45) · `docs/05-TRACEABILITY.md` · `docs/FEATURE-FLAGS.md` · `docs/03-ARCHITECTURE-SPEC.md`

## 1. Tujuan

Mengubah 15 baris Matrix C menjadi 15 tiket iteratif yang masing-masing punya target integrasi eksplisit ke Meal QC, sesuai lapisan (FE/BE/ML) dan status (BUILD/PARTIAL/SPEC_ONLY/FLAG). Hasil akhir tiap tiket: kode/test Meal QC yang lulus `verify_docs.py` + `pytest`, bukan salinan mentah dari `adopt/*`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `30-11-26-adopt-tickets/INDEX.md` + `AT-01.md`…`AT-15.md` | 15 tiket proper (user story + breakdown + AC Given/When/Then + edge cases + verification) |
| `docs/work/2026-11-30-adopt-tickets.md` | Rencana 15 tiket ini (baru) |

## 3. Bukti

```bash
ls docs/work/2026-11-30-adopt-tickets.md
```
Hasil: file tertulis; verifikasi penuh (`scripts/verify_docs.py`) belum dijalankan untuk rencana ini.

## 4. Keputusan

- **Urutan tiket** (setelah diskusi sesi): infra/platform dulu (T10, T14), lalu AI inti (T01, T03, T04, T06, T08), kemudian operasional dapur (T02, T05, T11, T12, T13), terakhir FE/shared (T07, T15) dan Lab/FLAG (T09). Alasan: tanpa gateway RAG/platform dan AI inti, tiket operasional tidak punya permukaan integrasi.
- **Target integrasi per tiket** ditulis sebagai endpoint/test Meal QC target, bukan "salin folder adopt/*".
- **Larangan tetap berlaku** (AGENTS.md): mode adopt = add-on Docker terpisah (`adopt/docker-compose.addons.yml`), integrasi resmi hanya lewat `kitchen-qc/app/adapters/` (P1, gateway OpenAI-compatible), flag OFF default (`FEATURE-FLAGS.md`), tidak ada framework/stack baru tanpa diminta.
- **Status tidak naik** tanpa test + bukti di `05-TRACEABILITY.md`. Tiap tiket di bawah menyebut endpoint/test target + flag yang dipakai.

## 5. Open question

- `D3` — Korpus SOP/halal (F02) belum ada; tiket T08 (kitchen-rag) tetap PARTIAL sampai korpus nyata tersedia.
- `D4/D11` — Ambang AKG per porsi (F05) belum tervalidasi; tiket T01 (Daily-Nutritions) tetap PARTIAL sampai diputuskan.
- `D12` — Ambang suhu rantai dingin (F06) belum diputuskan; tiket T02/T05 tetap PARTIAL.
- `Q-F11-3` — URL snapshot CCTV nyata (F11) belum ada; tiket T06 (yolo/cctv) tetap FLAG/PARTIAL.

## 6. Yang dilewati (wajib bila ada)

- Belum ada kode yang ditulis dalam tugas ini — ini rencana tiket saja, bukan implementasi. Tindak lanjut per tiket di §7.
- 15 tiket proper AT-01…AT-15 ditulis dengan skill per tahap (deliver-user-stories → epic-breakdown-advisor → deliver-acceptance-criteria → deliver-edge-cases → verification-methodology). Dua skill (`deliver-release-notes`/`deliver-prd`) tidak dipakai — hanya untuk tiket yang naik jadi PRD/release.

## 7. Next step

- [ ] Kerjakan tiket dari nomor 1 ke bawah (atau lompat dengan alasan di work log tiket).
- [ ] Setiap tiket: tulis work log sendiri `docs/work/2026-11-30-<slug>.md` + update dokumen kanonik (§7.2 AGENTS.md) + `pytest` + `verify_docs.py`.
- [x] 15 tiket proper ditulis di `./30-11-26-adopt-tickets/` (INDEX + AT-01…AT-15).

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| F01 foto / F03 voice / F02 RAG / F06 coldchain / F07 NL-SQL / F05 menu / F04 OCR / F10 platform / F11 live / F19 supplier / F22 ompreng / F23 offline / F43 passkey | `test_api_f01`, `test_api_f03_voice`, `test_ml_m2_rag`, `test_ml_m7`, `test_11_invoice_stub`, `test_ml_m8_eval`, `test_40_live_*`, `test_prototype_contracts` | Klaim integrasi tanpa bukti; status fitur naik tanpa test (melanggar `05-TRACEABILITY.md` §4) |

---

## Daftar 15 tiket

### 1. `Daily-Nutritions-Calculator/` → F05 Menu planner · PARTIAL · FE

- **Sumber:** `adopt/Daily-Nutritions-Calculator/` (PWA statis; `data/akg.csv`, `data/tkpi.csv`, `tools/build.py`).
- **Target integrasi:** `GET /v1/nutrition/akg` + tabel AKG Per porsi di `kitchen-qc/app/ml/m4_menu.py` (ganti stub `akg unverified`, `05-TRACEABILITY.md` §2 F05); frontend: kartu AKG di O03.
- **Flag:** — (dataset, bukan lab).
- **Bukti naik status:** `test_ml_m4_menu` lulus dengan AKG Permenkes 28/2019; butuh putusan `D4/D11`.
- **Iterasi:** T1a salin `akg.csv`/`tkpi.csv` sebagai fixture; T1b endpoint + test; T1c kartu O03.

### 2. `Text2SQL/` → F07 NL-to-SQL · SPEC_ONLY · BE + ML

- **Sumber:** `adopt/Text2SQL/` (FastAPI + sqlglot guard + OpenAI-compatible LLM; add-on :8103).
- **Target integrasi:** `POST /v1/nl-to-sql` (`kitchen-qc/app/api.py`) dengan read-only role + `LIMIT` injection (pola Text2SQL `backend/app/core`); frontend A01/A02 read-only.
- **Flag:** — (SPEC_ONLY, belum ada lab).
- **Bukti naik status:** spec `F07` + AC + test query read-only; butuh putusan `D13` (read-only policy).
- **Iterasi:** T2a audit guard Text2SQL (SELECT-only, AST); T2b endpoint di Meal QC; T2c UI A01.

### 3. `Transport_Temparature_Alert/` → F06 Cold chain · PARTIAL · BE + FE

- **Sumber:** `adopt/Transport_Temparature_Alert/` (Coldwatch API + web, add-on :8104).
- **Target integrasi:** `POST /v1/webhooks/coldchain` (sudah ada, HMAC) + outbox `GET /v1/outbox` (sudah ada) → tambah **explainable incident** (pola Coldwatch) di `kitchen-qc/app/ml/m7_coldchain.py`.
- **Flag:** — (`security.verify()` sudah ada).
- **Bukti naik status:** `test_ml_m7` + incident explainable; butuh `D12` (ambang suhu).
- **Iterasi:** T3a port kurva incident Coldwatch; T3b webhook → incident; T3c UI X01 stepper.

### 4. `Voice_Module/` → F03/F41 Voice + TTS · PARTIAL · BE + ML

- **Sumber:** `adopt/Voice_Module/` (TTS app, add-on :8101).
- **Target integrasi:** `POST /v1/kitchen-logs/tts` + `adapters/llm_tts.py` (sudah ada) → hubungkan ke `POST /v1/kitchen-logs/voice` (FR-1 BUILD) agar konfirmasi 2 kalimat denasa suara dapur.
- **Flag:** `voice_note` (OFF default, `FEATURE-FLAGS.md`).
- **Bukti naik status:** `test_api_f03_voice` + TTS dengan model terdaftar; butuh `TTS_MODEL` nyata + `D9` golden set.
- **Iterasi:** T4a koneksi Voice_Module → gateway env; T4b kurangi latensi STT→TTS; T4c QA WAV 16 kHz ≤120 dtk.

### 5. `clinic-cold-chain/` → F06 Cold chain · PARTIAL · BE + FE

- **Sumber:** `adopt/clinic-cold-chain/` (control-room; add-on :8102).
- **Target integrasi:** pola **control-room prioritas respons** untuk X01 (eskalasi alert) + dashboard suhu kulkas dapur; backend: `kitchen-qc/app/coldchain/`.
- **Flag:** — (pola, bukan fitur lab).
- **Bukti naik status:** `test_ml_m7` + eskalasi instan (F29); saat ini eskalasi instan **belum** (`05-TRACEABILITY.md` §2 F29 PARTIAL).
- **Iterasi:** T5a adopsi prioritas respons; T5b panel X01; T5c gabung dengan T3 (satu fitur F06, dua sumber).

### 6. `dokudata/` → F04/F20/F26 Nota & OCR · PARTIAL · BE + ML

- **Sumber:** `adopt/dokudata/` (foto struk → Excel tervalidasi; add-on :8105).
- **Target integrasi:** `POST /v1/invoices` (saat ini storage + basis estimasi) → OCR per baris nyata via `adapters/llm_vision.py` (P1).
- **Flag:** —.
- **Bukti naik status:** `test_11_invoice_stub` + OCR per baris; butuh `D10` + model vision terdaftar.
- **Iterasi:** T6a fixture struk Indonesia; T6b OCR `rows`/`total_rp`; T6c D04 Nota OCR (upload + field).

### 7. `yolo/` + `adopt/cctv-v2/` + `kitchen-gallery-cctv-repos/` → F01/F11/F40/F37 · PARTIAL/FLAG · BE + ML + FE

- **Sumber:** `adopt/yolo/` (KitchenGuard-AI, VisionTrack :8106, YOLOv8-CCTV-Analytics), `adopt/adopt/cctv-v2/`, `adopt/kitchen-gallery-cctv-repos/`.
- **Target integrasi:** tile CCTV + skor kru **tanpa menilai orang** (P4) — `GET /v1/qc/live/policy|frames|{id}.jpg|{id}.mjpeg` (sudah ada, F11 PARTIAL) + `packages/camera` HLS tile (`frontend/shared/packages/camera/`).
- **Flag:** `cctv_analytics` + `live_monitor` (OFF, label "Eksperimen · data simulasi").
- **Bukti naik status:** `test_40_live_*`, `test_ml_m9_live_ladder`; butuh `Q-F11-3` (URL CCTV nyata), `Q-F11-1` (uplink lapangan), bug precheck A11.
- **Iterasi:** T7a kamera nyata → policy; T7b tile HLS; T7c event gallery (tanpa skor kru).

### 8. `yolo-cctv-vlm/` → F01/F11/F37 VLM video · PARTIAL/FLAG · ML + FE

- **Sumber:** `adopt/yolo-cctv-vlm/` (SpatioScribe, Trace, argus, basira-video-intelligence, nurby — provider registry OpenAI-compatible).
- **Target integrasi:** VLM advisory di `adapters/llm_vision.py` untuk verdict F01; pola registry provider nurby (`provider-presets`) untuk `GET /v1/providers`.
- **Flag:** `cctv_analytics` (OFF).
- **Bukti naik status:** `test_golden_f01` + `test_providers_registry`; butuh provider terdaftar di registry (`05-TRACEABILITY.md` §2 F10).
- **Iterasi:** T8a audit registry nurby vs `/v1/providers`; T8b VLM advisory (bukan vonis, P4); T8c dokumentasi di `03-ARCHITECTURE-SPEC.md`.

### 9. `frontend-library-adopt/` → F23/F42/F03/F37 · PARTIAL/FLAG · FE

- **Sumber:** `adopt/frontend-library-adopt/` (17 ekstraksi berlisensi: bbox, offline queue, dexie-sync, media-recorder, hls-player, DOMPurify, dll).
- **Target integrasi:** sudah terhubung ke 7 SPA (`frontend/shared/packages/{audio,video,camera,networking,sandbox}/`); tersisa: wiring penuh ke antrian sinkron F23 (Idempotency-Key) + sanitizer `packages/sandbox` untuk semua laporan (XSS).
- **Flag:** `voice_note`, `incident_clip`, `live_monitor` (reuse, **tidak ada flag baru**).
- **Bukti naik status:** `test_prototype_contracts`, `test_media_module_contract`; OFF=0 byte, `min-h-12`, token `00-MASTER`.
- **Iterasi:** T9a Idempotency-Key di F23; T9b sanitizer semua render laporan; T9c audit bundle per app.

### 10. `kitchen-rag-repos/` → F02 RAG + F10 Platform/router · PARTIAL · BE + ML

- **Sumber:** `adopt/kitchen-rag-repos/` (Multi-tenant-RAG, enterprise-rag-gateway, llm-gateway-api, rag-document-qa).
- **Target integrasi:** `POST /v1/rag/ask` + `/v1/copilot/*` (sudah ada) · `m2` + embedding/rerank via `adapters/llm_embed.py` (P1); router `POST /v1/platform/router/classify` (F10).
- **Flag:** —.
- **Bukti naik status:** `test_ml_m2_rag`, `test_ml_m8_eval`; butuh korpus SOP/halal nyata (`D3`) + embedding/rerank model terdaftar.
- **Iterasi:** T10a korpus SOP; T10b embedding + BM25 (pola gateway); T10c eval RAGAS (`test_ml_m8_eval`).

### 11. `mbg-sppg-reference-pack/` → F12–F30/F40 · BUILD/PARTIAL · FE + BE + ML

- **Sumber:** `adopt/mbg-sppg-reference-pack/` — MBGHub (backbone), SisaNol (AI dapur), project-mbg (Gemini+PG), SafeServe (AI governance), SchoolPulse (voice+RAG) + rubric F01–F45 (`REPOS.md`).
- **Target integrasi:** referensi pola saja (bukan salinan): F14 rute (PostGIS MBGHub), F18/F22 waste (SisaNol GBM/OpenCV), F28 struktur Gemini (project-mbg), F36–F42 advisory (SafeServe), F34–F38 confidence/evidence (SchoolPulse).
- **Flag:** — (pola sesuai desain Meal QC).
- **Bukti naik status:** per fitur target (`test_route_optimizer`, waste aggregation, dst); **jangan** menyalin kode AGPL/LGPL tanpa cek lisensi (MBGHub LGPL-3.0).
- **Iterasi:** T11a rute → MBGHub; T11b waste → SisaNol; T11c confidence/evidence → SchoolPulse/SafeServe.

### 12. `supplier-opt-repos/` → F19 Evaluasi supplier · BUILD · BE + ML

- **Sumber:** `adopt/supplier-opt-repos/` (XGBoost ranking, autopricer, pricepilot, supplier-service, feed-audit-api).
- **Target integrasi:** `POST/GET /v1/suppliers/{id}/evals` (sudah BUILD) → tambah skor XGBoost learning-to-rank sebagai **observasi, bukan vonis** (P4).
- **Flag:** `fraud_detection` untuk alert variance (OFF, bukan tuduhan).
- **Bukti naik status:** `test_golden_f12_f30.py::test_golden_f19_*` + `test_api_f14_f15_f19_f21.py::test_f19_*`.
- **Iterasi:** T12a fitur ranking dari supplier-service; T12b kalibrasi observasi; T12c dashboard supplier.

### 13. `meal-waste-repos/` → F22/F17/F29 · BUILD/PARTIAL · BE + ML

- **Sumber:** `adopt/meal-waste-repos/` (Smart-food-waste, food-waste-nutrient, pilotproject, smartplate-ai).
- **Target integrasi:** `PUT/GET /v1/batches/{id}/waste` + `GET /v1/stats/waste-aggregation` + Q1–Q4 (BUILD) → tambah prediktor waste + panel evidence O01 (F17 masih PARTIAL).
- **Flag:** —.
- **Bukti naik status:** `test_05`, `test_22`, agregasi jalan; butuh panel evidence O01.
- **Iterasi:** T13a model waste; T13b panel evidence O01; T13c chart 7/30/90 hari.

### 14. `clones/` (uber/netflix) → F43 Passkey · FLAG · FE + BE

- **Sumber:** `adopt/clones/netflix-clones/04-niklasfulle` (`passkey-adapter.ts`: `withPasskeyMetadata` → `updateCounter`), uber 3 repo + netflix 4 repo lain sebagai pola dispatch/payment/streaming saja.
- **Target integrasi:** `passkey_login` di layar kunci Dapur (sudah ada kontrak `test_passkey_lock_contract`); port `updateCounter` + metadata passkey ke auth Meal QC.
- **Flag:** `passkey_login` (OFF, simulasi 0,9 dtk; tanpa WebAuthn/template di prototipe).
- **Bukti naik status:** kontrak + alur klik otomatis (P5); HTTPS/WebAuthn + ADR-0007.
- **Iterasi:** T14a port adapter passkey; T14b counter metadata; T14c alur klik e2e.

### 15. `gcp-sppg-cloud-refs/` → F36/F10 Platform · DILARANG · BE

- **Sumber:** `adopt/gcp-sppg-cloud-refs/` (agentsmithy, cloudsql-jump-start, sakhi-api, CIne-AI).
- **Target integrasi:** **tidak ada** — referensi dibaca saja. DILARANG deploy cloud per AGENTS.md §4 (semua `aws-*`/vendor cloud). Hanya pola gateway yang sudah diikuti: gateway OpenAI-compatible (`kitchen-qc/app/adapters/`), container Docker lokal (`Dockerfile` 314 MB, container sehat), Postgres/Valkey lokal.
- **Flag:** —.
- **Bukti / iterasi:** T15a (tidak ada kode) — satu-satunya tiket yang targetnya "tidak diintegrasikan"; catat di work log bahwa tiket ini selesai karena sudah dibaca dan tidak melanggar §4.
