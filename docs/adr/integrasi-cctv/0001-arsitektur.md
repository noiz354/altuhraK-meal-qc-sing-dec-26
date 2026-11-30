# ADR 0001 — Arsitektur Integrasi CCTV Meal QC (Owner & Dapur)

Tanggal: 2026-11-30 · Status: Accepted (owner 2026-11-30 — CCTV-00 gate lulus)

## Context
Owner butuh dashboard CCTV live per dapur + semua alert dari semua dapur. Dapur butuh tile per dapur + antrean. 7 SPA sudah berbahasa React 19 dengan `HlsPlayer.tsx` terpasang (flag `live_monitor` OFF = 0 byte). Backend FastAPI 57 route + PostgreSQL + Valkey + ARQ worker sudah jalan. 6 repo CCTV (25 kandidat dievaluasi `adopt/kitchen-cctv-repos-v2/setup.sh`) sudah di-clone ke `adopt/kitchen-cctv-repos-v2/clones/` (15 repo belum dijalankan di sini). Dua repo 404 (Track A–E #10 `alfi-j/chefcito`, Track F–N H02 `yemson/react-ts-hls-player`) — sisanya yang 404 dicatat di `REPOS-FN.md`.

## Keputusan
- **Browser viewer saja** — jangan menambah Django/Bun backend kedua. Semua stream lewat MediaMTX → HLS/WHEP → `HlsPlayer.tsx`.
- **FastAPI tetap satu-satunya backend** — CCTV worker menulis alert ke `/v1/batches/{id}/signals` (endpoint sudah ada) dengan dedup 30 dtk per batch+source (rate-limit sudah dipasang 2026-11-30 `sig_limiter`).
- **ADR-0005 tetap berlaku:** F11 Live = snapshot, bukan WebRTC. WHEP (vanshit) adalah phased upgrade — butuh ADR baru sebelum WHEP diterima.
- **P1:** Inferensi (YOLO) di worker Python (bukan browser, bukan FastAPI process). Bukan model LLM — YOLO bukan LLM.
- **Lisensi:** Semua 5 (vanshit, sunil, vijay, oloye, vigil) = tidak ada file LICENSE di root (All Rights Reserved) — ambil pola saja, JANGAN salin verbatim. G03 = MIT.

## Konsekuensi
- Owner live tile = `HlsPlayer.tsx` existing + grid per camera.
- Dapur live tab = `useConnectivity` + policy/frames (existing) + HlsPlayer bila flag ON.
- Tidak ada framework kedua, tidak ada queue kedua (ARQ tetap).

## Backlog tiket
- `CCTV-00` — Owner approval arsitektur ini (ADR ini) [masuk ke 0-README]
- `CCTV-01` — MediaMTX compose terpisah (`home-cctv docker/mediamtx/mediamtx.yml` sebagai referensi)
- `CCTV-02` — Worker YOLOv8n+ByteTrack (VisionTrack `detector.py` pola) [ADR 0004]
- `CCTV-03` — PostgreSQL schema alert (vanshit `api/src/db.ts` pola, VigilEye `database.py`)
- `CCTV-04` — Bun+Hono API tidak dipakai; FastAPI sebagai adaptor (ADR 0002)
- `CCTV-05` — Tile grid owner/dapur (`HlsPlayer.tsx` + `live_monitor` flag)
- `CCTV-06` — Alert gallery (ai-smart-surveillance Streamlit pola → React component)
- `CCTV-07` — Recording/playback DVR (home-cctv `recordings/playback.py` pola)
- `CCTV-08` — WebRTC/WHEP upgrade (phased, ADR baru)
- `CCTV-09` — Zone rules dapur (VigilEye Shapely polygon → Meal QC zone_a/b)
- `CCTV-10` — GenAI/ADK tetap P1 (ADR 0006/0007)
