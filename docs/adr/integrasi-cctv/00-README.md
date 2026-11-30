# Rekonsiliasi 6 Proyek CCTV + Integrasi Meal QC (Owner & Dapur)

Tanggal: 2026-11-30 · Folder ADR: `docs/adr/integrasi-cctv/`
Sumber: `adopt/kitchen-cctv-repos-v2/clones/` (6 repo: `cctv`, `ai-smart-surveillance`, `VisionTrack`, `Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection` (vanshit), `VigilEye`, `Screen-Recorder-React-JS-Frontend` (G03))

## Arsitektur Target (Owner = Dashboard, Dapur = Tile)

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                              BROWSER (7 SPA React 19)                              │
│  Owner (dashboard)  │ Dapur (tile per dapur)  │ Medis (alert)  │ Admin (sidak)  │
│  HlsPlayer.tsx      │ HlsPlayer.tsx (flag     │ SafeHtmlRenderer│ Providers     │
│  + Live tile grid   │ live_monitor OFF=0b)    │  semua alert   │ registry P1   │
└────────────────┬────────────────────────────────────────────────────────────────┘
                 │ WHEP/WebRTC (vanshit) atau HLS (home-cctv) — browser viewer saja
┌────────────────▼──────────────────────────┐
│         MediaMTX 1.21 (RTSP in)           │
│         (home-cctv docker/mediamtx)       │
│  RTSP_camera ──→ MediaMTX ──→ HLS/WHEP    │
└────────────────┬──────────────────────────┘
                 │ RTSP stream (dapur CCTV)
┌────────────────▼──────────────────────────┐
│  Python Worker (YOLOv8n + ByteTrack)      │
│  - VisionTrack detect.py → worker.py      │
│  - ai-smart-surveillance rules (zone/     │
│    loitering/crowding/after_hours)        │
│  - VigilEye database.py zone alert schema │
│  - Worker menangkap RTSP → deteksi →     │
│    tulis alert ke PostgreSQL (via Redis)  │
└────────────────┬──────────────────────────┘
                 │ Redis Streams (camera.commands + detection.events)
┌────────────────▼──────────────────────────┐
│  Bun+Hono API (vanshit api/)              │
│  - /v1/cameras CRUD + JWT auth            │
│  - WHEP proxy + WebSocket fanout          │
│  - PostgreSQL: users, cameras, alerts,    │
│    stats (dedup person_detected)          │
└────────────────┬──────────────────────────┘
                 │ REST/WebSocket
┌────────────────▼──────────────────────────┐
│  FastAPI Meal QC (existing)               │
│  - /v1/batches/{id}/signals (POST) —      │
│    sudah ada; rate-limit per-batch+source │
│  - /v1/providers (P1 gateway)              │
│  - Live policy/frames (F11 ADR-0005)      │
└────────────────────────────────────────────┘
```

**Kenapa ini cocok:**
- `sunilkmwtt/cctv` (home-cctv) memberi **DVR backbone**: MediaMTX config + PostgreSQL 17 + recording MKV + playback calendar; Django+htmx dashboard adalah second framework — **jangan jalankan dashboard Django di produksi** (pilih React viewer vanshit). Ambil `docker/mediamtx/mediamtx.yml` + `src/recordings/{models,playback,indexer}.py` saja.
- `vanshit14/...Person-Detection` memberi **live view WHEP + API idempotent + deduplication**: `api/{auth,db,config}.ts`, `api/repositories/`, `api/routes/`, `worker/worker.py`, `worker/camera_runner.py` (produces Redis events).
- `ai-smart-surveillance` memberi **alert layer**: `src/{alerts,database,detector,pipeline}.py` + `src/rules/{loitering,zone_intrusion,crowding,abandoned_object,after_hours}.py` — cocok dapur restricted area (raw meat / allergen zone).
- `oloyedev/VisionTrack` memberi **wiring reference**: `mediamtx/mediamtx.yml` + `database.py` (detection_sessions) + `detector.py` (YOLO+ByteTrack) + `camera.py`.
- `VigilEye` memberi **zone intelligence**: `database.py` (BaseDatabase alerts) + `detector.py` (thin YOLO wrapper) + `analytics.py` (zone alert schema).
- `Screen-Recorder-React-JS-Frontend` (G03) memberi **frontend WebCodecs export**: `src/services/webcodecs/` (exportHelpers/encodeVideoFrames/webcodecExportService) — sudah terinstal di `frontend/shared/packages/video/exportService.ts`.

**Lisensi semua 6:** Vanshit/Sunil/Vijay/Oloye/Vigil = tidak ada file LICENSE di root clone (berarti All Rights Reserved secara default — pola saja, jangan salin verbatim). G03 = MIT (Copyright 2026 Yap Wei Jun — `THIRD_PARTY_NOTICES.md` + mp4-muxer/webm-muxer).

## Tabel Keputusan per Komponen

| Komponen Meal QC | Sumber Dipakai | Jalur KLIKAN |
|---|---|---|
| Backend | FastAPI Meal QC (existing, 57 route) | Tidak tambah Django/Bun backend baru; API CCTV dipakai sebagai adaptor modul internal |
| Frontend | 7 SPA React 19 + HlsPlayer.tsx | Tambah tile grid per dapur di owner (Live tab dapur) |
| YOLO | ultralytics YOLOv8n (auto-download, belum komitmen `.pt` kecuali VisionTrack/VigilEye) | Worker Python terpisah (bukan di FastAPI process); output = alert JSON ke PostgreSQL |
| Machine Learning | ByteTrack (Ultralytics) | Worker: `detect.py` → sebarkan alert dedup per camera+zone |
| ADK | Google ADK (`google-adk`) via gateway OpenAI-compatible (P1) | Di worker FastAPI, bukan di worker CCTV |
| GenAI | LLM gateway (saja P1) | `ai_contract.py` tetap AiResult — CCTV tidak menambah model LLM baru di client |
| Alert | PostgreSQL `signals` (POST /v1/batches/{id}/signals) | Worker → ingest -> sinyal (source: sekolah/dapur/server) dengan dedup 30 dtk per batch+source |

## Folder ADR

Ada di `docs/adr/integrasi-cctv/`:
- `0001-arsitektur.md` — arsitektur target + keputusan kontrak
- `0002-backend.md` — backend FastAPI + CCTV adaptors
- `0003-frontend.md` — frontend 7 SPA + tile grid
- `0004-yolo.md` — worker YOLO + ByteTrack dikirim sendiri
- `0005-machine-learning.md` — deteksi, zone rules, alert dedup
- `0006-adk.md` — ADK orchestration (worker bukan model)
- `0007-genai.md` — LLM gateway P1 tidak berubah
- `0008-live-monitor.md` — F11 ADR-0005 (snapshot, bukan WebRTC) — *ADR-0005 tetap berlaku; WHEP adalah phased upgrade.*

Setiap ADR mencantumkan:
- Context → Keputusan → Konsekuensi
- Backlog tiket (Jira/Plane): CCTV-01 … CCTV-10 per komponen
- Skala agen: agent skills per skill yang dipasang (`skills-lock.json`)
