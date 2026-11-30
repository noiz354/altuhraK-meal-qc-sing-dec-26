# ADR 0008 — Live Monitor F11 ADR-0005 (Snapshot, bukan WebRTC)

Tanggal: 2026-11-30 · Status: Accepted (owner 2026-11-30 — CCTV-00 gate lulus, phased upgrade)

## Context
ADR-0005 menetapkan: F11 Live pantau dapur = snapshot T1 adaptif (bukan WebRTC). Saat ini `live_monitor` flag OFF, `live` tab di Dapur menampilkan policy/frames list (`GET /v1/qc/live/policy`, `GET /v1/qc/live/frames`, `POST /v1/qc/photos mode=monitoring`), bukan video streaming. `HlsPlayer.tsx` (camera) sudah terpasang di shared packages.

## Keputusan
- **Phase 1 (sekarang):** F11 snapshot tetap berlaku — dapur Live tab = policy + frames list; owner dashboard CCTV = tile snapshot (bukan stream) dari `GET /v1/qc/live/frames`.
- **Phase 2 (phased upgrade, ADR baru):** WHEP/WebRTC live (vanshit) atau HLS (sunil `home-cctv`) — ditulis sebagai ADR baru; tidak menimpa ADR-0005 tanpa approval owner. Butuh `LIVE_ENABLED` + kamera CCTV nyata (Q-F11-3).
- `kitchen3d` flag (dapur 3D 6 zona, three.js) tidak diubah — tidak ada mesin render kedua. SVG panzoom hanya bila WebGL gagal (AGENTS.md §3A).

## Konsekuensi
- Tidak ada kamera nyata diklaim sebagai sudah dibangun sebelum ADR baru disetujui. Flag `live_monitor` tetap OFF default (AGENTS.md §3A).
