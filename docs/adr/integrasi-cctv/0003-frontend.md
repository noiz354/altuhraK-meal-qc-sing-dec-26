# ADR 0003 — Frontend Integrasi CCTV (7 SPA React 19)

Tanggal: 2026-11-30 · Status: Accepted (owner 2026-11-30 — CCTV-00 gate lulus)

## Context
7 SPA di `frontend/{dapur,sekolah,sopir,owner,admin,medis,public}/src/*` (App.tsx TSX). `HlsPlayer.tsx` sudah terpasang di `frontend/shared/packages/camera/` (Gumlet MIT, forwardRef, lazy import `hls.js`, flag `live_monitor` OFF = 0 byte live mount). Dashboard owner & tile dapur belum ada.

## Keputusan
- **Viewer:** `HlsPlayer.tsx` existing (bukan viewer baru). URL stream dari `GET /v1/qc/live/frames` + `policy` (F11 ADR-0005). HLS (`<video src=m3u8>`) via `hls.js` bila browser tidak support native.
- **Tile grid:** Shell tile grid 3×3 (max 5 slot bottom nav, UX 00-MASTER): per dapur = 1 tile. Label zona dapur (6 zona sesuai `kitchen3d` di prototipe) — geometri fikif, tidak menonjolkan orang (P4: tidak menilai orang).
- **Alert overlay:** komponen Meal QC terpisah (bukan dari repo) — badges STATUS pass/warn/fail dari `signals` (sudah ada endpoint). Overlay tidak boleh menghalangi video (jangan menutup kamera).
- **4 app lain:** Admin (sidak/audit) tanpa live view; Medis (insiden) dengan link ke kamera batch terkait; Public (aduan) tanpa live view; Sopir (antar/jemput) dengan eta bukan video.
- **PWA:** `vite-plugin-pwa` runtimeCaching NetworkOnly untuk `/v1/` sudah ada — dilarang WebSocket runtime caching (bukan PWA use-case untuk stream).

## Konsekuensi
- Tidak ada framework kedua; tidak ada muxer/ONNX di frontend (flag OFF = 0 byte, AGENTS.md §3A).
- Token 00-MASTER: `var(--card)`, `var(--border)`, `var(--pass/--warn/--fail)`, min-h-12 (48px) pada semua tombol tile.

## Backlog: CCTV-05, CCTV-06
