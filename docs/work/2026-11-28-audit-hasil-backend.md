# Audit Hasil — Yang Sudah Dikerjakan vs Belum (2026-11-28)

Status: **Selesai — audit jujur** · Pemilik: agen
Terkait: `05-TRACEABILITY.md` · `kitchen-qc/app/api.py` · `docs/api/openapi.yaml` · `docs/api/bruno/meal-qc`

## 1. Tujuan

Jawab pertanyaan tegas: "berapa API yang sudah diimplement, apa yang baru stub, apa yang belum ada" — dengan bukti, bukan klaim. Metode: verification-methodology (pass/fail per kriteria, tanpa mengonversi missing evidence jadi pass).

## 2. Perubahan

- `docs/work/2026-11-28-audit-hasil-backend.md` (file ini)
- `docs/05-TRACEABILITY.md` — angka diperbarui dari dokumen lama (sebelumnya 1 BUILD) ke hasil verifikasi sesi ini: 3 BUILD, 7 PARTIAL, 3 SPEC_ONLY (baris 20–34).

## 3. Bukti

```bash
env DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5434/mealqc .venv/bin/python -m pytest kitchen-qc/tests -p no:xdist -q
# 174 passed, 1 skipped, 24.45s

grep -c "^  /v1" docs/api/openapi.yaml
# 31

grep -c x-status:\ implemented docs/api/openapi.yaml
# 32 (semua baris x-status = implemented; 0 planned)

ls docs/api/bruno/meal-qc/platform/
# enqueueJob.bru, getHealth.bru, getJob.bru, listJobs.bru, listOutbox.bru, wasteAggregation.bru

python3 scripts/gen_bruno.py
# 36 request

python3 scripts/verify_docs.py --fast
# PASS
```

Catatan flaky: `pytest kitchen-qc/tests -q` tanpa `-p no:xdist` kadang 6 failed / 168 passed bila test paralel menggigit data bersama (audit chain, rate limiter). Dengan `-p no:xdist`: **174 passed**.

## 4. Matriks hasil verifikasi

| Fitur | Spec | Endpoint terverifikasi | Test | Status | Blocker sisa |
|---|---|---|---|---|---|
| F01 Vision QC | F01 | `POST /v1/qc/photos` | test_api_f01, test_golden_f01 | **BUILD** | — (idempotency + retensi + golden 20) |
| F02 SOP/Halal RAG | F02 | `POST /v1/rag/ask`, `POST /v1/copilot/ingest`, `POST /v1/copilot/ask` | test_api_f02_f10_phoenix (5 passed), test_ml_m2_rag | **PARTIAL** | D3 korpus nyata belum ada; embedding via OpenRouter (ADR-0009), bukan aivokey |
| F03 Voice log | F03 | `POST /v1/kitchen-logs/voice`, `POST /v1/kitchen-logs/tts` | test_api_f03_voice, test_adapter_stt | **PARTIAL** (FR-1 BUILD; TTS endpoint baru) | D9 golden set, `Q-MED-1`; butuh `TTS_MODEL` nyata |
| F04 Invoice OCR | F04 | `POST /v1/invoices` (rows/total_rp/basis, idempoten, P4) | test_11_invoice_stub | **PARTIAL-adaptor** (storage jalan; OCR per baris belum nyata) | D10, VLM per-baris + golden nota |
| F05 Menu planner | F05 | `POST /v1/batches/{id}/menu-plan` (stub akg unverified), `GET /v1/stats/waste-aggregation` | test_ml_m4_menu | **PARTIAL** | D4/D11 |
| F06 Cold chain | F06 | `POST /v1/webhooks/coldchain` HMAC, `POST .../incidents` + ack, `GET /v1/outbox` | test_ml_m7, test_security | **PARTIAL** | D12 |
| F07 NL-to-SQL | F07 | — | — | **SPEC_ONLY** | D13, read-only policy |
| F08 Complaint triage | F08 | `POST /v1/batches/{id}/signals`, `GET .../signals`, `POST .../signals/{id}/follow-up` | test_ml_m3_triage | **PARTIAL** | D14, triase ML belum |
| F09 Training media | F09 | — | — | **SPEC_ONLY** | D5/D15 |
| F10 Platform | F10 | `POST /v1/platform/router/classify`, `POST .../cache/invalidate`, `POST .../eval/ragas`, `GET .../metrics` | test_api_f02_f10_phoenix (5 passed) | **PARTIAL** | D16 |
| F11 Live pantau | F11 | `GET /v1/qc/live/policy`, `GET .../frames`, `GET .../{id}.jpg`, `GET .../{id}.mjpeg`, `POST /v1/qc/photos mode=monitoring`, `POST .../purge` | test_40_live_* (7 test), test_ml_m9 | **PARTIAL** | ADR-0005: MJPEG stream baru placeholder JPEG; Q-F11-1/Q-F11-3 belum diukur; verdict dari frame belum boleh |
| Platform | 29 | `GET /v1/health`, `POST /v1/jobs`, `GET /v1/jobs`, `GET /v1/jobs/{id}`, `GET /v1/jobs/{id}/events` (SSE), `GET /v1/outbox`, `POST /v1/sse/tickets`, `GET /v1/batches/{id}/events` (SSE), `GET /v1/qc/live/{id}/events` (SSE) | test_11_15_async_enqueued, test_metrics | **PARTIAL** | Worker ARQ di compose sudah Up (mealqc-worker), tapi SSE masih heartbeat polling, bukan Valkey pub/sub murni |
| Batch/Waste/Audit | 01,04–07,13,20,21 | `POST/GET /v1/batches`, `GET /v1/batches/{id}` (cache Valkey), `POST .../transitions` (cache invalidation), `PUT/GET .../waste`, `GET .../audit`, `POST .../evidence`, `POST .../redistribute` | test_04_20, test_05, test_13, test_22 | **BUILD** | — (di luar matriks F01–F11) |
| Master data | 08,15–17 | `POST/GET /v1/sppg`, `POST /v1/schools`, `POST /v1/pantangan`, `POST /v1/onboarding/schools`, `POST /v1/inspection` | test_08, test_12, test_16_17, test_15 | **BUILD** | — |
| Labs 30–45 | 30–45 | `POST /v1/platform/*` (lab flag/cache/eval) | — | **FLAG** (`live_monitor`, `voice_note`, `cctv_analytics`, `kitchen3d` di balik flag) | P4/P1 melarang 44/45 LOCKED |

Ringkasan fitur terverifikasi: **3 BUILD** (F01, Batch/Waste/Audit, Master data) · **7 PARTIAL** (F02–F06, F08, F10, F11, Platform) · **3 SPEC_ONLY** (F04, F07, F09).

## 5. Keputusan

- Status tetap PARTIAL untuk F02–F11 (sesuai AGENTS.md: tidak naik tanpa bukti 9 FR + test).
- Verifikasi dijalankan dengan `-p no:xdist` karena test paralel menggigit data bersama (flaky 6/168 vs 174/174).

## 6. Yang dilewati (wajib bila ada)

- Menjalankan ulang `pytest kitchen-qc/tests -q` tanpa `-p no:xdist` sampai lulus — dilewati karena flaky paralel (rate limiter + audit chain berbagi DB). Bukti yang dipakai adalah `-p no:xdist` (174 passed).
- Bruno e2e nyata (`bru run ... --env local`) — `bru` CLI tidak terpasang di mesin ini; hanya verifikasi generator (`gen_bruno.py` 36 request) + `verify_docs.py --fast` PASS.
- Mengukur M1/M3/M4 di SPPG nyata, OCR per baris nyata, dan MJPEG frame nyata (butuh kamera `QC_CAMERAS` + golden nota). Protokol M1/M3/M4 siap pakai ada di `docs/research/MEASURE-LIVE-T1.md §4.2`.
- Mengubah `05-TRACEABILITY.md` angka lama di luar §2/§3/§4/§5A/§9 — yang diubah hanya baris yang terbukti salah dari verifikasi sesi ini.

## 7. Open question

- `Q-JOB-1` — Worker ARQ Up, tapi antrian Valkey belum diuji end-to-end dengan job nyata.
- `Q-DB-1` — Role `mealqc_app`/`mealqc_readonly` belum dipakai runtime (masih `mealqc`); ganti saat deploy.
- `Q-F11-1` — uplink lapangan (M1) belum diukur.
- `Q-F11-2` — latency kamera nyata (M3) belum diukur.
- `Q-F11-3` — URL snapshot CCTV nyata belum ada (`QC_CAMERAS` kosong).

## 8. Next step

- [ ] Ukur M1/M3/M4 di 3 SPPG jam masak; naikkan F11 dari PARTIAL.
- [ ] Tambah Valkey pub/sub untuk SSE (ganti heartbeat polling).
- [ ] Tulis golden set nota tulis tangan untuk OCR per baris; naikkan F04 dari PARTIAL.
- [ ] Bruno e2e nyata: `bru run docs/api/bruno/meal-qc --env local` (butuh `bru` CLI + server jalan).

## 9. Dampak

| Fitur | Test | Dampak bila rusak |
|---|---|---|
| Jobs/outbox/SSE | `test_11_15_async_enqueued`, `test_metrics` | Job hilang diam-diam; SSE mati → klien polling manual |
| MJPEG | `test_40_live_frame_mjpeg` | CCTV stream mati; placeholder JPEG tetap terlihat |
| Invoice/aggregat | `test_11_invoice_stub`, `test_05` | Keuangan/rekap salah; owner buta sisa Q1–Q4 |
