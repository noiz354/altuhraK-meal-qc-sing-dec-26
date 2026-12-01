# 03 — Architecture Spec: Meal QC

Status: **Draft baseline** · Versi 1.0 · Diperbarui 2026-11-27
Sumber: `kitchen-qc/` (kode berjalan), `00-CONSTITUTION.md`, `research/TECH-STACK-NOV2026-RECOMMENDATION.md`,
`archive/MEAL-QC-INFERENCE.md`, `research/ML-CAPABILITY-MAP.md`.

Dokumen ini menetapkan **batas sistem, kontrak, keamanan, dan bukti**. Angka yang dikutip
terverifikasi dari repo; target yang belum diputuskan ditandai OPEN.

## 1. Status hari ini (terverifikasi)

| Hal | Nilai |
|---|---|
| Framework | FastAPI 0.163.1 + httpx + Pillow + pillow-heif |
| Endpoint | **1**: `POST /v1/qc/photos` |
| Modul | `app/` + `ml/m1..m9` + adapter gateway `llm_*` + registry provider (lihat §3/§4) |
| Test | **74 lulus** (`pytest kitchen-qc/tests -q`), tanpa jaringan |
| Data | SQLite (`qc_records`, `audit_logs` hash chain) |
| Auth | `X-Api-Key` = `QC_API_KEY` (dev: `dev-admin-token`) |
| UI | Prototipe statis di `inspiration/`; **belum** terhubung ke API |
| Deploy | **belum ada** Dockerfile/URL; folder belum git repo |
| Media | `assets/` 753 MB (jangan di-commit) |

## 2. Konteks sistem

```mermaid
flowchart LR
  D["Dapur (mobile)<br/>foto + voice"] --> API["FastAPI<br/>/v1/qc/photos"]
  S["Sekolah (link)<br/>terima / hitung sisa"] -.-> API
  O["Owner (web)<br/>keputusan"] --> API
  API --> PRE["precheck<br/>blur/gelap/dHash"]
  PRE -->|ok| V["Provider terdaftar<br/>vision / chat / STT"]
  PRE -->|retake| D
  V --> GATE["AiResult.gate()<br/>evidence + confidence"]
  GATE --> DB[("qc_records + audit_logs<br/>SQLite now / Postgres target")]
  DB --> O
  EXT["BGN / dinas / ERP"] -.->|"webhook HMAC"| API
```

## 3. Komponen

| Komponen | Tanggung jawab | Status |
|---|---|---|
| `app/api.py` | validasi upload, auth, panggil precheck+vision, gate, simpan | BUILD |
| `app/ai_contract.py` | `AiResult` + gate `auto/needs_review` | BUILD |
| `app/providers.py` + `app/adapters/llm_*.py` | registry provider + gateway kompatibel-OpenAI/Google, retry 2×, `502` jujur bila gateway mati | BUILD |
| `app/adapters/llm_vision.py` | VLM advisory F01 (`GatewayVision.classify` → `AiResult`; `GatewayError` → 502) | BUILD |
| `app/security.py` | HMAC sign/verify, anti-replay 300 dtk, send webhook | BUILD (library) |
| `app/store.py` | `qc_records`, `audit_logs` hash chain + trigger immutability | BUILD |
| `app/ml/m1_vision_qc.py` | precheck blur/gelap, dHash, prompt vision | BUILD |
| `app/ml/m2_rag.py` | chunk + retrieve + jawab bersitasi / `NOT_FOUND` | PARTIAL (tanpa endpoint, D3) |
| `app/ml/m3_triage.py` | klaster keluhan + urgensi | PARTIAL (tanpa endpoint) |
| `app/ml/m4_menu.py` | menu + gizi dari `akg.csv`/`tkpi.csv` (AT-01) | PARTIAL (status kepatuhan menunggu ambang) |
| `app/ml/m5_forecast.py` | forecast sisa | PARTIAL (D37/D38) |
| `app/ml/m6_risk.py` | skor risiko | PARTIAL (bobot asumsi) |
| `app/ml/m7_coldchain.py` | cek suhu/rantai dingin | PARTIAL (D12) |
| `app/coldchain/` | AT-05 control-room: `prioritas.py` (leksi-grafis), `eskalasi.py` (X mnt, 3-status), `store.py` (tabel aditif + panel) | PARTIAL (D12) |
| `app/ml/m8_eval.py` | recall@5 / MRR | PARTIAL (belum router/cache) |

## 4. Kontrak API

### 4.1 Yang berjalan

`POST /v1/qc/photos` · header `X-Api-Key` · `multipart/form-data` field `file`
(jpg/jpeg/png/heic, ≤ 8 MB).

```json
{
  "id": "3f6c…",
  "verdict": "PASS|WARN|FAIL|retake",
  "confidence": 0.82,
  "gate": "auto|needs_review",
  "evidence": ["talam: nasi tersisa ±40%"],
  "model": "<model vision/chat terdaftar>",
  "prompt_version": "f01-v0",
  "reasons": ["blur"],
  "dhash": "1234567890"
}
```

Kode: `200` sukses · `401 invalid_api_key` · `413 file_too_large` · `415 format/precheck` ·
`422 piksel` · `429 queue_full` (spec; belum diimplementasikan). Idempotency: **belum ada**
di kode — spec F01 mewajibkan.

### 4.2 Kontrak lengkap

**Sumber kebenaran: `docs/api/openapi.yaml`** (OpenAPI 3.1.0 — 21 path, 24 operation,
18 schema; +3 path AT-05 2026-11-30). Tabel di bawah adalah ringkasan; jangan menambah endpoint tanpa mengubah spec.

**Resource akar adalah batch** (`adr/0006-batch-centric-api.md`). Semua bukti, sisa, sinyal,
insiden, dan audit bersarang di `/v1/batches/{batch_id}/...`. Tidak ada endpoint per ompreng.

| Endpoint | Fitur | `x-status` |
|---|---|---|
| `POST /v1/qc/photos` | F01 | **implemented** |
| `POST /v1/batches` · `GET /v1/batches` · `GET /v1/batches/{id}` | Batch | planned |
| `POST /v1/batches/{id}/transitions` | Batch | planned |
| `POST/GET /v1/batches/{id}/evidence` | F01/F03 | planned |
| `PUT /v1/batches/{id}/waste` | F01 | planned |
| `POST/GET /v1/batches/{id}/signals` | F08 | planned |
| `POST /v1/batches/{id}/incidents` · `.../ack` | Insiden (lama) | planned |
| `GET /v1/incidents?kelompok=aktif\|riwayat` · `POST /v1/incidents/{id}/ack` · `GET /v1/coldchain/panel` | F06/F29 (AT-05) | **implemented** |
| `POST /v1/batches/{id}/menu-plan` | F05 | planned |
| `GET /v1/batches/{id}/audit` | Audit | planned |
| `POST /v1/rag/ask` | F02 | planned |
| `POST /v1/webhooks/coldchain` | F06 | **implemented** |
| `GET /v1/qc/live/policy` · `.../{camera_id}.jpg` · `.mjpeg` · `/frames` | F11 | planned |
| `GET /v1/health` | Platform | planned |

### 4.2b VLM advisory F01 (AT-08)

**Sumber pola:** `adopt/yolo-cctv-vlm/nurby` (AGPL-3.0-or-later) — **hanya pola registry**.
`frontend/src/lib/provider-presets.ts` (`kind`/`url`/`model`/`needsKey` → `kind`/`base_url`/`default_model`/`keyRequired`,
satu sumber kebenaran antara Settings dan Onboarding) — **tanpa menyalin kode AGPL, tanpa runtime AGPL**.
Padanan di Meal QC: `GET /v1/providers` + `app/providers.py` (`resolve(conn, "vision")` membaca DB per request).
Provider yang didaftarkan untuk AT-08 (2026-11-30): `name=openrouter-vision-AT08`,
`kind=openai_compatible`, `base_url=https://openrouter.ai/api/v1`,
`api_key_env=OPENROUTER_KEY` (key di `~/.bashrc`, hanya nama env masuk DB),
`models={"vision": "deepseek/deepseek-v4-flash-vision-exp"}` (vision-exp; **bukan**
`deepseek/deepseek-v4-flash` yang non-vision → 404 image-unsupported), `is_default=true`.
Perintah daftar: `tools/register_openrouter_vision.py` (produces 201, ping 200 `pong`).
Golden nyata lewat endpoint: `tools/golden_openrouter_vision.py`
(`real_kitchen.jpg` → `FAIL 0.9 auto`; kafe `036` → `PASS 0.55 needs_review`; blur-bokeh → retake precheck).
Catatan DB: fixture `conftest._TABLES` mencakup `providers` — test lain menghapus baris
provider bersamaan; pendaftaran wajib dijalankan ulang sebelum golden.

| Kontrak F01 | Nilai |
|---|---|
| Alur | `POST /v1/qc/photos` → `m1.precheck()` (blur/gelap) → lolos: `GatewayVision.classify` → `AiResult.gate()` → simpan |
| Precheck gagal | `verdict=retake`, `model=precheck`, `gate=needs_review`, **vision tidak dipanggil** |
| Respons sukses | `verdict`, `confidence`, `gate`, `evidence`, `model`, `prompt_version`, `reasons`, `dhash` |
| Tanpa evidence | `gate=needs_review` (P4) |
| Gateway vision mati | `502 {"detail": "vision_gagal:…"}` (AC-5) — bukan verdict dummy, bukan 500 |
| Registry tanpa secret | hanya `api_key_env` (nama) + `has_key: bool`; nilai secret tak pernah keluar |
| `default_model` | model vision bila ada, jatuh ke chat (pola Nurby `default_model`) |
| Flag | `cctv_analytics` OFF tidak mengikat F01 foto ompreng (jalur demo utama) |

**Provider vision sudah terdaftar** (AT-08, 2026-11-30): `openrouter-vision-AT08`
(`deepseek/deepseek-v4-flash-vision-exp`). Tanpa provider ini `_vision_now()` jatuh ke
adapter `unconfigured`, `classify` gagal → 502 jujur. Status F01 tetap PARTIAL sampai
kontrak A1 diputuskan.

Aturan kontrak (dijaga `scripts/check_api_contract.py`):

1. Setiap hasil AI memakai `AiResult`; tanpa `evidence` → `needs_review`; `model` +
   `prompt_version` wajib.
2. Format error **selalu** `{"detail": "<snake_case>"}` — bukan `{"error": ...}`.
3. `x-status` harus cocok dengan kode: `implemented` = ada route di `app/api.py`.
4. Endpoint WebRTC/RTSP/HLS/SSE/WebSocket **dilarang** (ADR-0005).

### 4.2a CORS dan container

| Hal | Nilai | Catatan |
|---|---|---|
| CORS | env `CORS_ORIGINS` (daftar dipisah koma) | Kosong = middleware **tidak** dipasang. Diperlukan agar prototipe `docs/inspiration/` bisa memanggil API dari origin lain. |
| Image | `Dockerfile` → `meal-qc:latest` (314 MB) | python:3.12-slim, non-root uid 10001, `libheif1` untuk HEIC |
| Healthcheck | `GET /openapi.json` | `/v1/health` masih `planned`, jangan dipakai di HEALTHCHECK |
| Port | 8000 | `uvicorn app.api:create_app --factory` |

### 4.3 Tooling kontrak

| Alat | Perintah | Fungsi |
|---|---|---|
| Bruno | `npx bru run docs/api/bruno/meal-qc` | koleksi 21 request, dibuat dari spec |
| Generator | `python3 scripts/gen_bruno.py` | OpenAPI → `.bru` (jangan edit manual) |
| Hook kontrak | `python3 scripts/check_api_contract.py` | `--spec` / `--drift` / `--bru` |
| Hook git | `bash scripts/install_hooks.sh` | pre-commit, **warning saja** |

Setiap request Bruno punya `script:pre-request` (ambil `apiKey`/`idempotencyKey` dari env,
gagal bila kosong) dan `script:post-response` (status harus salah satu yang didokumentasikan
di spec). Terverifikasi: `422` → PASS, `404` pada endpoint `planned` → FAIL.

## 5. Keamanan

| Kontrol | Aturan | Bukti |
|---|---|---|
| Auth API | `X-Api-Key` dibandingkan constant-time? | Saat ini `!=`; **gap**: pakai `hmac.compare_digest` |
| Secret | hanya env; `KC_ENV=production` fail-closed bila kosong/lemah | `config.py` |
| Webhook masuk | `X-Signature: sha256=…`, `X-Timestamp`, toleransi 300 dtk, tolak replay | `security.verify`, 6 test |
| Upload | ekstensi whitelist + batas 8 MB + precheck piksel | `api.py`, test |
| PII | tanpa nama/wajah siswa; foto frame talam | P4 |
| Kamera & SSRF | URL kamera **hanya** dari env `QC_CAMERAS`, tidak pernah dari request; kredensial tidak pernah ke browser | F11 FR-4 |
| Mask privasi | persegi hitam (Pillow) sebelum simpan + sebelum kirim ke model; tanpa model wajah | F11 FR-7 / `F11-DATA-PRIVACY.md` |
| Retensi | foto 30 hari auto-purge | belum diimplementasikan (lifecycle storage) |

## 6. Data & persistensi

Skema berjalan: `qc_records(id, created_at, verdict, confidence, evidence, model,
prompt_version, gate)` + `audit_logs(seq, record_id, event, prev_hash, row_hash, created_at)`.

Konstitusi P2 menetapkan **PostgreSQL + pgvector** dan Object Storage (penyedia terkelola belum ditetapkan).
Kode memakai SQLite. Ini **deviasi sadar** untuk prototipe → `adr/0004-sqlite-prototype-deviation.md`
dengan syarat keluar: pilot multi-user, data > 1 batch, atau butuh vektor.

## 7. Reliabilitas & observabilitas

- Retry model: 2× (backoff 2 dtk, 6 dtk) lalu `needs_review`; tidak fail-open ke jawaban.
- Timeout adaptor 30 dtk; p95 target **OPEN-QUESTION (D18)**.
- Log JSON per request: `record_id`, verdict, gate, model, prompt_version, confidence,
  jumlah evidence, latency, alasan precheck.
- Audit: hash chain + trigger tolak update/delete; `verify_chain()` tersedia.
- Idempotency upload: **gap** (spec F01 FR-1).

## 8. Test & verifikasi

| Lapis | Isi | Perintah |
|---|---|---|
| Unit/API | 74 test, `httpx.MockTransport`, tanpa jaringan | `.venv/bin/python -m pytest kitchen-qc/tests -q` |
| Golden F01 | `tests/golden` + `test_golden_f01.py` | ikut pytest |
| Security | 6 test HMAC/replay | `test_security.py` |
| Audit | hash chain + immutability | `test_store.py` |
| Kalibrasi blur | 36 foto, ambang `FOCUS_MIN=1.545` | `tests/fixtures/blur-calibration.json` |

Golden set 20 per fitur (P5) baru terpenuhi untuk F01; fitur lain belum.

## 9. Drift yang tercatat

| # | Spec bilang | Kode melakukan | Tindakan |
|---|---|---|---|
| A1 | `POST /v1/qc/checks`, `scores{porsi,higiene,kesegaran}` | `POST /v1/qc/photos`, `verdict/confidence/gate/evidence` | **Kode menang** sampai spec direvisi; catat di 05 |
| A2 | Idempotency key wajib | belum ada | tambah sebelum pilot |
| A3 | Postgres + pgvector | SQLite | ADR-0004 |
| A4 | Retensi 30 hari | belum ada lifecycle | tambah di storage |
| A5 | `config.py` merujuk `D37/D38` | tidak ada di daftar global | ganti ke ID yang benar (Q-ML1/Q-ML2) |
| A6 | Auth key `!=` | rawan timing | `hmac.compare_digest` |

## 10. ADR

- ADR lama inferensi (arsip historis; *Superseded*)
- `adr/0010-provider-registry-no-vendor-lock-in.md`
- `adr/0002-hmac-webhook.md`
- `adr/0003-ai-advisory-gate.md`
- `adr/0004-sqlite-prototype-deviation.md`
- `adr/0005-live-monitor-t1-adaptive.md`
- `adr/0007-staff-auth-passkey.md`

## 11. Shared libraries frontend (2026-11-30)

`frontend/shared/packages/{audio,video,camera,networking,sandbox}/` — kode ported dari `adopt/frontend-library-adopt/`
(hasil clone→cek lisensi→ekstrak 15 repo Track A–E + 15 repo Track F–N, lihat `adopt/shared-frontend-repos/REPOS.md`
dan `REPOS-FN.md`). Prinsip: TETAP tanpa framework kedua; semua adaptasi hormati token 00-MASTER.md + `min-h-12` (48px);
inferensi tetap via adapter registry (P1); flag OFF = 0 byte (AGENTS.md §3A).

| Paket | Sumber MIT/Apache verbatim | Flag memakai |
|---|---|---|
| `packages/audio/` | F01 `react-media-recorder` (hook), F02 `react-voice-visualizer` (waveform) | `voice_note` (sudah ada) |
| `packages/video/` | G03 `Screen-Recorder-React-JS-Frontend` (WebCodecs exportService; React 19+Vite 6 exact), G02 `react-media-tools` (editor), G04 `Video-Trim` (trim + test 44×44) | `incident_clip` (sudah ada) |
| `packages/camera/` | H01 `react-hls-player` (HlsPlayer); H02 404 SKIP | `live_monitor` (sudah ada) |
| `packages/networking/` | I01 `offline-ts` (zero-dep), I02 `connectivity-js` (`<Connectivity>`, `useAction`) | offline banner (bukan fitur baru) |
| `packages/sandbox/` | J01 `DOMPurify` (**≥ 3.3.2**, CVE-2026-0540), J02 `isomorphic-dompurify` (prioritas rendah) | XSS sanitizer (bukan fitur baru) |

Belum terintegrasi ke `frontend/shared/` (pola saja): AMBER F03/F04/F05; RED G01 `kody-video` (FSL-1.1-ALv2 — otomatis proprietary setelah 2 tahun).
Track K–N (Location/Security/Cookie/Lainnya) belum di-scout.
