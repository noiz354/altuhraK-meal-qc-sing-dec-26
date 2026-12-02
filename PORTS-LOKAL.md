# Prompt: Port & Deskripsi Servis — Jalan Lokal

Gunakan prompt ini untuk menyalin ke agen/terminal lain:

---

## Prompt (siap copy-paste)

Jalankan stack Meal QC secara lokal. Semua port adalah port host (dari laptop kamu), bukan port dalam container. Perintah utama yang harus berhasil:

```bash
# 1. Database & cache (host langsung, bukan Docker)
# Postgres sudah terpasang di host port 5433. Kalau belum:
#   sudo apt install postgresql-16 ; service postgresql start
#   psql -h 127.0.0.1 -p 5433 -U postgres -c "CREATE USER mealqc WITH PASSWORD 'mealqc-local-only' SUPERUSER; CREATE DATABASE mealqc OWNER mealqc;"
#   psql -h 127.0.0.1 -p 5433 -U mealqc -d mealqc -c "CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pgcrypto;"
# Valkey: sudo apt install valkey ; systemctl start valkey  (port 6379)

# 2. API backend
cd /Users/kamu/Projects/meal-qc   # folder repo ini
source .venv/bin/activate
export ENV=LOCAL
export DATABASE_URL=postgresql://mealqc:mealqc-local-only@127.0.0.1:5433/mealqc
cd kitchen-qc
python -m uvicorn app.api:create_app --factory --host 127.0.0.1 --port 8017
# cek: curl http://127.0.0.1:8017/v1/health  -> {"status":"ok",...}

# 3. Frontend (satu per persona, dev server Vite)
cd frontend/owner      && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5173
cd frontend/dapur      && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5174
cd frontend/sekolah    && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5175
cd frontend/public     && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5176
cd frontend/sopir      && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5177
cd frontend/admin      && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5178
cd frontend/medis      && export VITE_API_TARGET=http://localhost:8017 && npm run dev -- --host 127.0.0.1 --port 5179

# 4. (opsional) Monitor — profile "obs": docker compose --profile obs up -d
#    Prometheus :9090  · Grafana :3001  · Loki :3100
# 5. (opsional) CCTV — profile "cctv": docker compose --profile cctv up -d
#    MediaMTX RTSP 8554 · HLS 8888 · WHEP 8889
```

## Tabel port (semua dari sisi host)

| Servis | Port host | Deskripsi singkat |
|---|---|---|
| **Meal QC API** (kitchen-qc) | **8017** | FastAPI: endpoint `/v1/qc/photos`, `/v1/kitchen-logs/voice`, batch, waste, signals, audit, settings. Health: `GET /v1/health`. Container internal: 8000 → host 8023. |
| **Owner** (web) | **5173** | Meja keputusan pagi ini: sisa Q1–Q4 per sekolah, 3 kartu keputusan, grafik tren, ayar suhu. Proxy `/v1` → API 8017. |
| **Dapur** (PWA) | **5174** | Kru unggah foto ompreng (F01) + voice note (F03) + nota + pantau dapur. Tombol ≥64 px untuk tangan basah. |
| **Sekolah** (PWA) | **5175** | Guru: terima ompreng, hitung sisa Q1–Q4, antrean offline, pantangan siswa (`siswa_ref`, tanpa nama). |
| **Publik** (du) | **5176** | Kanal aduan orang tua via QR (tanpa akun) + laporan harian. |
| **Sopir** (PWA) | **5177** | Tugas antar/jemput ompreng, stepper 5 status, antrean offline, alasan gagal (5 opsi). |
| **Admin** (web) | **5178** | A01 sidak, A02 audit hash-chain, eval Phoenix, provider registry, feature flags. |
| **Medis** (portal) | **5179** | Daftar insiden, ACK, sinyal batch terkait, tindak lanjut (tanpa data pasien nyata). |
| **Postgres + pgvector** | **5433** | Host langsung (`mealqc` superuser + ext `vector`). Di Docker: 5434 → 5432. |
| **Valkey** | **6379** | Cache + antrean + job storage (pengganti Redis). |
| **Supabase Auth** (opsional) | **9999** | Bila butuh JWT auth (profile: auth). |
| **Prometheus** (opsional) | **9090** | Scrape `/metrics` API (profile: obs). |
| **Grafana** (opsional) | **3001** | Dashboard monitoring (profile: obs). |
| **Loki** (opsional) | **3100** | Log agregasi (profile: obs). |
| **MediaMTX RTSP** (opsional) | **8554** | Proxy CCTV: RTSP → HLS/WHEP (profile: cctv). |
| **MediaMTX HLS** (opsional) | **8888** | Stream HLS CCTV untuk browser (profile: cctv). |
| **MediaMTX WHEP** (opsional) | **8889** | Ingest WHEP WebRTC CCTV (profile: cctv). |
| **Coolify** (opsional) | **8001** | UI pengelolaan Docker host (profile: ops). |
| **Docs prototipe** | **8765** | `python3 -m http.server 8765` untuk `docs/inspiration/` (demo owner/dapur/lapangan). |

## Detail per servis + API yang dipakai (frontend → backend)

### API 8017 — kontrak `docs/api/openapi.yaml`
- **Health**: `GET /v1/health` → `{status, version, db}` (pytest: `curl http://127.0.0.1:8017/v1/health`)
- **Batch & lifecycle**: `GET/POST /v1/batches`, `GET /v1/batches/{id}`, `POST /v1/batches/{id}/transitions` (`to`, `jumlah`, `idempotency_key`, header `Idempotency-Key` wajib — dobel-klik tidak tercatat ganda)
- **Sisa Q1–Q4**: `GET/PUT /v1/batches/{id}/waste` (`Q1..Q4` 0–100, `source` = manual)
- **Sinyal/triase**: `GET/POST /v1/batches/{id}/signals`, `POST /v1/batches/{id}/signals/{signal_id}/follow-up`
- **QC foto (F01)**: `POST /v1/qc/photos` (form-data `file`, `mode` qc/monitoring, header `Idempotency-Key` wajib)
- **Voice note (F03)**: `POST /v1/kitchen-logs/voice`, `POST /v1/kitchen-logs/tts` (2 kalimat), `POST /v1/invoices` (nota OCR)
- **Menu plan**: `POST /v1/batches/{id}/menu-plan` (`MenuPlanBody`: `horizon_days` 1–30 default 10, `include_foodbank`)
- **Redistribusi**: `POST /v1/batches/{id}/redistribute` (201; wajib `verifikasi_suhu: true`, I5 — tanpa itu 422 `verifikasi_suhu_required`)
- **Insiden**: `POST /v1/batches/{id}/incidents` + `POST /.../ack` (ACK medis)
- **Pantangan**: `POST /v1/pantangan` (`siswa_ref` 4–6 alfanumerik, kategori) — tanpa nama anak (P4)
- **Settings**: `GET/PUT /v1/settings`, `PUT /v1/settings/{key}` (hanya owner/admin; kunci: coldchain/akg/rag/triage/**escalation**; aturan: tier2 > tier1; sumber tunggal 5/10/30 dari `config.ESCALATION_*_MIN`)
- **Platform/Admin**: `/v1/inspection` (sidak), `/v1/batches/{id}/audit` (hash-chain verifikasi), `/v1/platform/eval/ragas` (eval Phoenix), `/v1/providers` (CRUD + test), `/v1/dashboard/recordings` (CCTV), playlist CCTV `/v1/cameras`
- **Semua endpoint wajib** `X-Api-Key` (401 tanpa) + `Idempotency-Key` di transisi/foto.

### Owner 5173 — baca API
```js
// frontend/owner/src/api.ts (tunggal; api.js dihapus 2026-12-02)
fetch GET  /v1/batches                       // daftar untuk tabel sisa
fetch GET  /v1/batches/{id}/waste            // sisa per batch yang diklik (Q1-Q4)
fetch GET  /v1/settings                       // settings owner (coldchain/akg/rag/triage/escalation)
fetch PUT  /v1/settings/{key}                 // simpan (key, value number)
fetch POST /v1/batches/{id}/signals/{signalId}/follow-up  // tindak lanjut sinyal
fetch POST /v1/batches/{id}/redistribute      // wajib verifikasi_suhu:true (I5)
fetch POST /v1/batches/{id}/incidents         // buka insiden dari owner
fetch POST /v1/batches/{id}/incidents/{id}/ack
fetch POST /v1/batches/{id}/menu-plan         // usulan menu nyata (bukan hardcode)
```

### Dapur 5174 — baca API
```js
// frontend/dapur/src/api.js
uploadPhoto(file, {idempotencyKey})          // POST /v1/qc/photos  (FormData)
uploadVoice(blob, sppgId)                     // POST /v1/kitchen-logs/voice
requestTtsConfirm(text)                       // POST /v1/kitchen-logs/tts
uploadInvoice(file, idempotencyKey)           // POST /v1/invoices   (nota)
```

### Sekolah 5175 — baca API
```js
// frontend/sekolah/src/api.js
transition(batchId, to, jumlah, idem, actor='sekolah')  // POST /transitions
putWaste(batchId, waste)                                  // PUT /v1/batches/{id}/waste
getWaste(batchId)                                         // GET  /v1/batches/{id}/waste
listBatches()                                             // GET  /v1/batches
createPantangan(siswaRef, kategori)                       // POST /v1/pantangan
verifyOnboarding(schoolId, slots)                         // POST /v1/schools/{id}/verify*
createSignal(batchId, 'sekolah', text)                    // POST /v1/batches/{id}/signals
listSignals(batchId)                                      // GET  /v1/batches/{id}/signals
```

### Publik 5176 — baca API
```js
fetch GET  /v1/batches                                    // daftar untuk QR match
fetch POST /v1/batches/{batchId}/signals  { source:'ortu', text }
```

### Sopir 5177 — baca API
```js
// frontend/sopir/src/api.js
listBatches()                                              // GET /v1/batches
getRoutePlan(sppgId, tanggal, mode)                        // GET /v1/routes/…/plan *
getBatch(batchId)                                          // GET /v1/batches/{id}
transition(batchId, to, idem, jumlah)                      // POST /transitions
uploadEvidence(batchId, kind, blob, idem)                  // POST /v1/batches/{id}/evidence (FormData)
```

### Admin 5178 — baca API
```js
// frontend/admin/src/api.js
listBatches()                                              // GET /v1/batches
createInspection(schoolId, strata, checklist)              // POST /v1/inspection
getAudit(batchId)                                          // GET /v1/batches/{id}/audit
runEval(rows, prevMrr)                                     // POST /v1/platform/eval/ragas
listProviders()                                            // GET /v1/providers
createProvider(body) / updateProvider(id, body) / deleteProvider(id)  // CRUD
setDefaultProvider(id)                                     // PUT /v1/providers/{id}/default
fetchProviderModels(id)                                    // POST /v1/providers/{id}/models
testProvider(id)                                           // POST /v1/providers/{id}/test
```

### Medis 5179 — baca API
```js
// frontend/medis/src/api.js
listBatches()                                              // GET /v1/batches
listSignals(batchId)                                       // GET /v1/batches/{id}/signals
createIncident(batchId, reportedBy, symptoms, severity)    // POST /v1/batches/{id}/incidents
ackIncident(batchId, incidentId, ackedBy)                  // POST /v1/batches/{id}/incidents/{id}/ack
```

### Postgres 5433
- Host langsung: `psql -h 127.0.0.1 -p 5433 -U mealqc -d mealqc`. Extension `vector` sudah terpasang sejak migrasi 2026-11-29.
- Di Docker: `5434 → 5432` (`postgres` service, `pgdata` volume).

### Valkey 6379
- Cache (`CACHE_*`), job queue ARQ, rate-limit. Key: `live:policy`, `batch:*`.
- Di compose: `mealqc-valkey`, label RFC Redis-compatible. Tanpa persistensi (`--appendonly no`).

### Prometheus 9090 (opsional)
- Scrape `GET /metrics` API (Prometheus format `0.0.4`). Profil: `docker compose --profile obs up -d`.
- Rules: `grafana/prometheus/rules.yml`. Volume: `prometheus-data`.

### Grafana 3001 (opsional)
- Dashboard monitoring (profile: obs, port host 3001 → container 3000).
- Login: `admin / ${GRAFANA_ADMIN_PASSWORD:-admin}`. Volume: `grafana-data`.
- Grafana tidak disambungkan ke Meal QC API secara langsung (hanya Prometheus).

### Loki 3100 (opsional)
- Grafana Loki untuk log agregat (profile: obs).
- Tanpa auth lokal; untuk produksi letakkan di jaringan private.

### MediaMTX 8554/8888/8889 (opsional)
- Proxy CCTV: RTSP langsung kamera → HLS (browser) + WHEP (WebRTC ingest).
- Profil: `docker compose --profile cctv up -d`. Konfig: `infra/mediamtx/mediamtx.yml`.
- API membaca `QC_CAMERAS` dari config (env).

### Coolify 8001 (opsional)
- UI untuk kelola Docker host (profile: ops). **Butuh VPS**, bukan cocok untuk laptop lokal murni.
- Koneksi: Docker socket host via volume (Hanya analisis — bukan deploy Meals QC).

## Aturan port

- Semua frontend (5173–5179) **hanya** proxy `/v1` → API host **8017**. Jangan langsung ke container.
- API native (lokal) = 8017. API container (Docker) = host 8023 → dalam 8000.
- Postgres native = 5433; container = host 5434 → dalam 5432.
- Kalau tiga port bertabrakan (8017, 5173–5179, 5433), matikan proses lain atau pindah via env (`VITE_API_TARGET`, `FE_*_PORT`, `DOCKER_*_HOSTPORT`).

