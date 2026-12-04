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
| Deploy | `Dockerfile` (image API), `docker-compose.yml` (17 service, 5 profil), `infra/terraform/gcp/` (belum di-apply); belum ada URL demo. Urutan deploy: §12 |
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

## 12. Topologi deploy — toposort per servis (2026-12-02)

Urutan ini diturunkan dari dependensi nyata di repo, bukan urutan keinginan:
`docker-compose.yml` (`depends_on`), `infra/terraform/gcp/*.tf` (`depends_on` +
referensi implisit), `Dockerfile`, `frontend/cloudrun/Dockerfile`, `infra/cctv-worker/Dockerfile`,
`kitchen-qc/app/store.py` (`connect()` + `_run_migrations`), dan `scripts/db-init.sql`.

### 12.1 GCP / CLOUD (`infra/terraform/gcp`)

```mermaid
flowchart TD
  subgraph L0["L0 · fondasi akun"]
    T01["T01 terraform init<br/>+ 15 API GCP"]
  end
  subgraph L1["L1 · paralel: jaringan, registry, secret, bucket"]
    T02["T02 VPC + subnet 10.20.0.0/20"]
    T04["T04 Artifact Registry"]
    T05["T05 Secret Manager: 5 secret"]
    T11["T11 Bucket media + lifecycle 30/30/7"]
  end
  subgraph L2["L2 · layanan privat"]
    T03["T03 PSA peering"]
    T06["T06 Cloud SQL Postgres 17"]
    T10["T10 Memorystore Redis 7.2<br/>(profil produksi saja)"]
  end
  subgraph L3["L3 · isi data & rahasia"]
    T07["T07 database mealqc + user + password"]
    T12["T12 secret version<br/>DATABASE_URL, LLM_API_KEY, ADMIN_TOKEN, QC_API_KEY, WEBHOOK_SECRET"]
  end
  subgraph L4["L4 · izin"]
    T13["T13 3 service account<br/>+ IAM secret/bucket/registry"]
  end
  subgraph L5["L5 · artefak"]
    T14["T14 build + push 9 image<br/>api, cctv-worker, 7 PWA"]
  end
  subgraph L6["L6 · skema DB (wajib sebelum API)"]
    T15["T15 CREATE EXTENSION vector + pgcrypto"]
    T16["T16 terapkan kitchen-qc/migrations/*.sql"]
  end
  subgraph L7["L7 · runtime"]
    T17["T17 Cloud Run API"]
    T18["T18 VM edge"]
  end
  subgraph L8["L8 · permukaan pengguna"]
    T19["T19 Cloud Run 7 PWA (nginx + proxy /v1)"]
  end
  subgraph L9["L9 · pengawasan"]
    T20["T20 uptime check /v1/health + alert + budget"]
  end

  T01 --> T02
  T01 --> T04
  T01 --> T05
  T01 --> T11
  T02 --> T03
  T03 --> T06
  T03 --> T10
  T06 --> T07
  T05 --> T12
  T04 --> T13
  T05 --> T13
  T11 --> T13
  T12 --> T13
  T04 --> T14
  T12 --> T14
  T06 --> T15
  T07 --> T15
  T15 --> T16
  T12 --> T17
  T13 --> T17
  T16 --> T17
  T10 --> T17
  T02 -.->|"hemat: Valkey di VM edge"| T17
  T12 --> T18
  T13 --> T18
  T14 --> T18
  T17 --> T19
  T14 --> T19
  T17 --> T20
```

Satu urutan linear yang sah (toposort; nomor = langkah, bukan nomor T):

```text
T01 → T02 → T04 → T05 → T11 → T03 → T06 → T07 → T10 → T12 → T13 → T14 → T15 → T16 → T18 → T17 → T19 → T20
```

Jalur kritis (paling panjang, menentukan waktu): `T01 → T02 → T03 → T06 → T15 → T16 → T17 → T19 → T20`.
`T14` (build image) hanya di jalur kritis PWA (`T14 → T19`), bukan jalur API.

Urutan start di dalam `T18` (VM edge, `infra/terraform/gcp/edge-startup.sh.tftpl`):

```mermaid
flowchart LR
  E1["E1 valkey<br/>(hanya profil hemat)"] --> E2["E2 mediamtx<br/>RTSP 8554 → HLS 8888/8889"]
  E1 --> E3["E3 arq-worker<br/>10 fungsi job"]
  E2 --> E4["E4 cctv-worker<br/>YOLOv8n → Redis Streams → alerts"]
  E3 --> E4
  E5["E5 cron rsync rekaman → bucket tiap 10 mnt"] -.->|"butuh bucket + gcloud auth"| E2
```

### 12.2 Lokal / DOCKER (`docker-compose.yml`)

```mermaid
flowchart TD
  subgraph C0["C0 · artefak"]
    B0["B0 docker build -t meal-qc:local ."]
  end
  subgraph C1["C1 · infrastruktur (paralel)"]
    P0["P0 postgres pgvector:pg17<br/>init scripts/db-init.sql"]
    V0["V0 valkey 8"]
    O1["O1 prometheus"]
    O2["O2 loki"]
    M0["M0 mediamtx (profil cctv)"]
  end
  subgraph C2["C2 · aplikasi"]
    A0["A0 meal-qc-api :8023"]
    W0["W0 worker ARQ"]
    S0["S0 supabase-auth (profil auth)"]
    K0["K0 coolify (profil ops)"]
    G0["G0 grafana (profil obs)"]
  end
  subgraph C3["C3 · 7 PWA"]
    F0["F0 frontend owner/dapur/sekolah/public/sopir/admin/medis"]
  end

  B0 --> A0
  B0 --> W0
  P0 -->|healthy| A0
  V0 -->|healthy| A0
  P0 -->|healthy| W0
  V0 -->|healthy| W0
  P0 -->|healthy| S0
  P0 -->|healthy| K0
  O1 --> G0
  O2 --> G0
  A0 --> F0
```

`cctv-worker` **bukan** service compose (hanya ada di VM edge / `infra/cctv-worker`), jadi ia
tidak masuk graf C2; urutannya `M0 → cctv-worker` dengan syarat `postgres` + `valkey` hidup.

### 12.3 Jebakan urutan (terverifikasi di kode)

| # | Jebakan | Bukti | Akibat bila dilanggar |
|---|---|---|---|
| O1 | Extension `vector` + `pgcrypto` HARUS ada **sebelum** API start | `store.py:324,335` memakai `vector(1024)` di `SCHEMA` yang dijalankan `connect()` (`store.py:504`); extension dipasang di dua lapis: `store.py` (`connect()` sebelum `cur.execute(SCHEMA)`) + terraform `data.tf` (`null_resource.create_extension_vector` sebelum Cloud Run). Test: `test_pgvector_extension.py::test_pgvector_ada`, `::test_pgcrypto_ada`, `::test_probe_vector_type`, `::test_tabel_vector_sudah_tercreate` | API gagal connect/`UndefinedObject: type "vector" does not exist`; tidak ada endpoint yang hidup. Verifikasi di Cloud SQL: `SELECT extname,extversion FROM pg_extension WHERE extname IN ('vector','pgcrypto')` + probe `SELECT '[1,2,3]'::vector` (prosedur di `docs/deploy/ensure-pgvector-cloudsql.md` langkah 2) |
| O2 | Migrasi `kitchen-qc/migrations/*.sql` **tidak ikut image** | `Dockerfile:29` hanya `COPY kitchen-qc/app ./app`; `store.py:483` default `MIGRATIONS_DIR=kitchen-qc/migrations` → `is_dir()` false → `_run_migrations` return | Di Docker/Cloud Run tabel migrasi (notifikasi, siswa, CCTV, harga) tidak pernah dibuat walau API 200 |
| O3 | `scripts/db-init.sql` hanya jalan saat volume Postgres **masih kosong** | `docker-compose.yml:32` mount `docker-entrypoint-initdb.d` | Volume lama tanpa extension/skema `auth` → API crash (O1) dan `supabase-auth` gagal start |
| O4 | Image harus sudah di-push **sebelum** VM edge dibuat | `vm.tf:75` hanya menunggu IAM/secret; `edge-startup.sh.tftpl:53` `docker run` image API; `set -euo pipefail` di baris 3 | Startup script berhenti di `arq-worker`; `mediamtx` jalan tanpa worker, `cctv-worker` tidak pernah naik |
| O5 | PWA compose menunggu API **started**, bukan healthy | `docker-compose.yml:212-272` `depends_on: [meal-qc-api]`; proxy `/v1` pakai `resolver` (`frontend/owner/nginx.conf:8`) | Request pertama 502 sampai API siap (~beberapa detik) |
| O6 | `VITE_API_KEY` dibundel saat **build** image PWA | `frontend/cloudrun/Dockerfile:12-16` | PWA tanpa kunci → semua panggilan `/v1` 401; build ulang wajib setelah rotasi `QC_API_KEY` |
| O7 | Profil hemat: `VALKEY_HOST` = IP internal VM edge, bukan `localhost` | `main.tf:32`; `cloudrun.tf` env `VALKEY_HOST` | API Cloud Run hidup tapi cache/antrean error sampai Valkey di VM naik |
| O8 | `grafana` menunggu `prometheus` + `loki`, `prometheus` scrape `meal-qc-api:8000` | `docker-compose.yml:162`; `grafana/prometheus/prometheus.yml` | Panel kosong bila API belum ada — tidak fatal, jangan dianggap bukti API sehat |

Catatan: `supabase-auth` (profil `auth`) butuh skema `auth` dari `scripts/db-init.sql:8`;
`coolify` (profil `ops`) hanya alat coba, bukan jalur deploy produksi.

## 13. Cross-check egress internet: MediaMTX, YOLO, object storage (2026-12-02)

Klaim yang diuji: *"MediaMTX, YOLO, dan object storage S3-like round-trip keluar internet
(di luar VPC) karena biaya."* Hasil penelusuran kode frontend, backend, binary, dan adapter AI:

| # | Klaim | Verdict | Bukti eksak | Konsekuensi biaya |
|---|---|---|---|---|
| E1 | MediaMTX keluar internet | **Sebagian benar** | MediaMTX jalan di VM edge `--network host` (`infra/terraform/gcp/edge-startup.sh.tftpl:48-51`), punya IP publik (`vm.tf:13-16`); port HLS/WHEP 8888/8889 hanya dibuka bila `viewer_source_cidrs` diisi (`network.tf:64-78`) | Egress internet hanya untuk **browser → edge** (HLS/WHEP) dan **NVR → edge** (RTSP, `network.tf:57-70`). API → MediaMTX **dirancang privat** (`network.tf:36-44` buka 6379/8554/8888/8889 dari subnet) |
| E2 | YOLO keluar internet per frame | **Salah** | `infra/cctv-worker/worker.py:65` `YOLO("yolov8n.pt")`; sumber default `rtsp://127.0.0.1:8554/test` (`worker.py:28`, `edge-startup.sh.tftpl:56-57`) — worker & MediaMTX di VM yang sama | Inference **loopback, 0 egress**. Internet hanya saat **unduh bobot** `yolov8n.pt` di run pertama (ultralytics ambil dari GitHub) + saat **build image** (`infra/cctv-worker/Dockerfile`: `pip install torch`, `ultralytics`) |
| E3 | Object storage S3-like keluar internet | **Belum benar hari ini — tergantung env** | `object_store.py:15` endpoint default `http://127.0.0.1:9000`, boto3 S3v4 `connect_timeout=2`, `retries=1` (`object_store.py:44-50`); **tidak ada** service S3/SeaweedFS di `docker-compose.yml`; **tidak ada** env `S3_*` di `infra/terraform/gcp/*.tf`; CLOUD memakai GCS FUSE `/mnt/media` (`cloudrun.tf:66-73`) | LOCAL: loopback, 0 internet. DOCKER: `127.0.0.1` di dalam container = container itu sendiri → put gagal → `s3_fallback_lokal` → disk (`api.py:3746,3839,3957,4312`). CLOUD: tetap **mencoba** localhost S3 tiap upload (≈2 dtk + 1 retry) lalu fallback disk. Internet **baru** terjadi bila `S3_ENDPOINT_URL` diarahkan ke provider S3 eksternal |
| E4 | (tidak diklaim) AI gateway keluar internet | **Benar, dan ini yang terbesar** | `config.py:32` `LLM_BASE_URL`; default `https://generativelanguage.googleapis.com/v1beta/openai/` (`variables.tf`); `cloudrun.tf:53` komentar "Gemini API lewat internet"; `llm_vision.py:65` POST `{base_url}/chat/completions` | Setiap verdict foto/voice/chat = 1 request internet. Ini yang layak dihitung kuota, bukan YOLO |
| E5 | (tidak diklaim) OTLP/Phoenix | **Benar (hanya compose)** | `docker-compose.yml` env `OTEL_EXPORTER_OTLP_ENDPOINT: https://v73169.tail3689cd.ts.net/phoenix`; `otlp.py:12` | Trace keluar ke tailnet. CLOUD tidak memakai ini (Cloud Logging) |

### 13.1 Diagram jalur egress

```mermaid
flowchart LR
  subgraph PUB["Internet publik"]
    CAM["Kamera / NVR dapur"]
    BR["Browser owner + dapur<br/>(7 PWA)"]
    GEM["Gateway AI<br/>generativelanguage.googleapis.com"]
    PHX["Phoenix OTLP<br/>v73169.tail3689cd.ts.net"]
    REG["Docker Hub · PyPI · npm · GitHub<br/>(yolov8n.pt)"]
    S3X["S3-compatible eksternal<br/>(hanya bila S3_ENDPOINT_URL diisi)"]
  end
  subgraph EDGE["VM edge 10.20.0.10 · subnet 10.20.0.0/20"]
    MTX["MediaMTX<br/>RTSP 8554 · HLS 8888 · WHEP 8889"]
    YOLO["cctv-worker<br/>YOLOv8n + ByteTrack"]
    ARQW["arq-worker"]
    VK["Valkey :6379<br/>(profil hemat)"]
  end
  subgraph RUN["Cloud Run"]
    PWA["7 PWA nginx :8080"]
    API["meal-qc-api"]
  end
  subgraph PRIV["Layanan privat"]
    SQL[("Cloud SQL 5432")]
    GCS[("Bucket media GCS<br/>mount /mnt/media")]
  end
  subgraph LOKAL["Host lokal / Docker"]
    S3L["SeaweedFS 127.0.0.1:9000"]
  end

  CAM -->|"RTSP · internet bila NVR di luar VPC"| MTX
  MTX -->|"RTSP loopback 127.0.0.1:8554 · 0 egress"| YOLO
  MTX -->|"HLS/WHEP · IP publik :8888/:8889"| BR
  BR -->|"/v1/* same-origin"| PWA
  PWA -->|"proxy /v1 → API"| API
  API -->|"VPC 8888/8889 · env MTX_* wajib override"| MTX
  API -->|"VPC"| SQL
  API -->|"VPC :6379"| VK
  API -->|"internet · PRIVATE_RANGES_ONLY → rute default"| GEM
  API -->|"GCS FUSE · platform"| GCS
  API -.->|"compose saja"| PHX
  API -.->|"LOCAL loopback · DOCKER/CLOUD gagal → fallback disk"| S3L
  API -.->|"opsional · biaya egress"| S3X
  YOLO -->|"Redis Streams · VPC"| VK
  YOLO -->|"alerts · VPC"| SQL
  ARQW -->|"VPC"| VK
  ARQW -->|"VPC"| SQL
  ARQW -->|"internet bila job memanggil model"| GEM
  YOLO -.->|"run pertama: unduh bobot"| REG
  REG -.->|"build-time saja"| API
  REG -.->|"build-time saja"| PWA
```

Baca: garis **tebal penuh** = trafik runtime; **putus-putus** = opsional/build-time.
Hanya 4 tepi runtime yang benar-benar keluar internet: `CAM→MTX`, `MTX→BR`, `API→GEM`,
`ARQW→GEM` (+ `API→PHX` di compose).

PNG (2600×1400 canvas, scale 2, latar putih): [jalur egress](diagrams/03-architecture-spec-s13-1-egress-jalur.png).

### 13.2 Toposort langkah yang menyentuh egress

```mermaid
flowchart TD
  G0["G0 build image<br/>Docker Hub · PyPI · npm · GitHub"]
  G1["G1 bucket media + lifecycle"]
  G2["G2 VM edge: IP publik + subnet"]
  G3["G3 image cctv-worker<br/>bobot di-bake atau izinkan egress run pertama"]
  G4["G4 MediaMTX up :8554/:8888/:8889"]
  G5["G5 cctv-worker → RTSP loopback"]
  G8["G8 secret AI gateway<br/>LLM_API_KEY + LLM_BASE_URL"]
  G6["G6 API env MTX_HLS_URL/MTX_WHIP_URL<br/>→ edge:8888/:8889"]
  G7["G7 PWA VITE_HLS_BASE<br/>→ URL edge publik"]
  G9["G9 S3 eksternal (opsional)"]
  G10["G10 OTLP/Phoenix (opsional)"]

  G0 --> G3
  G0 --> G6
  G1 --> G6
  G2 --> G4
  G3 --> G5
  G4 --> G5
  G2 --> G6
  G4 --> G6
  G8 --> G6
  G6 --> G7
  G6 --> G9
  G6 --> G10
```

Urutan linear sah: `G0 → G1 → G2 → G4 → G3 → G5 → G8 → G6 → G7 → G9 → G10`
Jalur kritis: `G0 → G2 → G4 → G6 → G7` (5 langkah).

PNG (1400 px, scale 2, latar putih): [toposort langkah egress](diagrams/03-architecture-spec-s13-2-egress-toposort.png).

### 13.3 Jebakan egress (terverifikasi, semuanya bikin "privat" gagal diam-diam)

| # | Jebakan | Bukti | Akibat |
|---|---|---|---|
| X1 | Port MediaMTX di config ≠ port di binary/firewall | `config.py:375-376` `:19888`/`:19889`; `mediamtx.yml` `:8888`/`:8889`; `network.tf:42-43` buka `8888,8889` | API memanggil port yang tidak ada. Default `127.0.0.1` di Cloud Run = instance sendiri → HLS/WHEP publish 502/connection refused |
| X2 | Default kamera juga memakai port 19888/19889 | `api.py:1908-1910`, `store.py:1318-1320` (`18554`/`19888`/`19889`) | Kamera baru otomatis dapat URL mati di CLOUD; jalur privat API→MTX tidak pernah terpakai |
| X3 | PWA tidak punya proxy `/hls` | `LiveTile.tsx:15-21` default `VITE_HLS_BASE="/hls"`; `frontend/*/nginx.conf` dan `frontend/cloudrun/nginx.conf.template` hanya `location /` + `/v1/` | HLS 404 → tile jatuh ke snapshot `/v1/qc/live/{id}.jpg`; tanpa `VITE_HLS_BASE` saat build, "live" praktis = polling snapshot |
| X4 | `S3_ENABLED` default `true` + endpoint localhost | `config.py:120-121`; `object_store.py:35` | Tiap upload foto/frame/nota menunggu koneksi S3 yang pasti gagal (2 dtk, 1 retry) sebelum fallback disk — latensi tanpa manfaat, dan objek tidak masuk GCS lewat S3 |
| X5 | `presigned_get()` tidak dipanggil siapa pun | `object_store.py:76`; `grep presigned_get` hanya definisi | URL unduh sementara tidak pernah dipakai; unduhan selalu lewat server (`GET /v1/photos/{id}` → `object_store.get`) = egress API, bukan browser |
| X6 | Bobot YOLO diunduh saat runtime | `worker.py:65` `YOLO("yolov8n.pt")` | VM edge butuh egress internet pada run pertama; bila egress ditutup karena biaya, worker gagal start (`set -euo pipefail` membuat startup script berhenti) |
| X7 | `egress = PRIVATE_RANGES_ONLY` bukan "tanpa internet" | `cloudrun.tf:53` | Trafik non-RFC1918 (Gemini, S3 eksternal) tetap keluar lewat rute default; yang tidak lewat VPC hanyalah lalu lintas publik. Tidak ada Cloud NAT di `*.tf` (grep `router_nat` = 0 hasil) sehingga egress internet keluar dari IP Google, bukan IP tetap |

### 13.4 Kesimpulan biaya (yang bisa dipertahankan)

- **Yang memang keluar internet dan sulit dihindari:** gateway AI (per verdict) dan HLS/WHEP
  browser→edge. Keduanya ditentukan ukuran payload × frekuensi, bukan arsitektur jaringan.
- **Yang bisa dibuat 100% privat tanpa biaya tambahan:** YOLO (sudah loopback — cukup jangan
  biarkan unduh bobot saat runtime) dan API→MediaMTX (cukup perbaiki X1/X2: satu env + port
  firewall yang sudah terbuka).
- **Yang belum tersambung sama sekali:** object storage. Hari ini yang menyimpan bytes adalah
  disk container/VM (fallback), bukan S3. Memilih S3 eksternal = keputusan biaya baru, bukan
  kondisi sekarang.
