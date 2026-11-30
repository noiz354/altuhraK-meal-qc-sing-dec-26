# packages/video — Track G
Sumber verbatim MIT/Apache: `adopt/frontend-library-adopt/G03-screen-recorder-react19/` (React 19 + Vite 6 exact match,
WebCodecs + mp4-muxer/webm-muxer), `G02-react-media-tools/` (VideoEditor), `G04-video-trim/` (Apache-2.0 trim + test 44×44).
G01 `kentcdodds/kody-video` adalah RED (FSL-1.1-ALv2) — POLA SAJA, tidak disalin verbatim (di luar folder ini).
Peta ke `frontend/shared/packages/video/`:
- `exportService.ts` — WebCodecs export pipeline (dari G03) — flag `incident_clip` (OFF = 0 byte, lazy WebCodecs)
- `VideoTrimmer.tsx` — trim/split (dari G02/G04) — token `--pass/--warn/--fail`, button `min-h-12` (48px), test 44×44
Larangan: tidak ada ffmpeg.wasm / second engine; tidak ada WebRTC server; inferensi tetap via adapter (P1).
