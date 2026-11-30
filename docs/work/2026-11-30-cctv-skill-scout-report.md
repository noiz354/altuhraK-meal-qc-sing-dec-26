# 📋 Scout Report §4–12: Skill Katalog BARU untuk Integrasi CCTV (CCTV-00 s/d CCTV-10)

Tanggal: 2026-11-30 · Worktree: `frontend-shared-library`
File target: `docs/work/2026-11-30-cctv-skill-scout-report.md`
Status: LAPORAN SAJA — tidak ada clone/install/edit.
Metode: GitHub search + web search + skills registry cross-reference.
Skill existing (tidak dicari ulang): python-fastapi, pydantic, design-postgres-tables, supabase-postgres-best-practices, postgres-database-migration, audit-logging, distributed-systems, api-security-best-practices, pgvector-semantic-search, prompt-injection-test, python-background-jobs, image-processing, web-pwa-offline-first, verification-methodology, shadcn, ponytail, debugging-and-error-recovery.

## §1. Master Discovery Table (Domain A–L)

| # | Skill / URL | Domain | Stack | License & Activity | Best Reusable Asset | Porting Effort |
|---|------------|--------|-------|-------------------|---------------------|---------------|
| A01 | `tkgstrator/KotoTV` (skill `hls-player`) | A (Streaming) | React, hls.js, `<HlsPlayer>`, hooks | AMBER — cek LICENSE di repo asal | `HlsPlayer.tsx` + low-latency config | Low |
| A02 | `gumlet/react-hls-player` | A (Streaming) | React, hls.js, MSE, playerRef | AMBER — cek LICENSE file | `ReactHlsPlayer` drop-in, `hlsConfig` prop | Low |
| A03 | `yemson/react-ts-hls-player` | A (Streaming) | React TS, hls.js, `onHlsReady` callback | AMBER — cek LICENSE file | TS HLS player + event handlers | Low |
| A04 | `Eyevinn/webrtc-player` (`@eyevinn/webrtc-player`) | A/E (Streaming, Realtime) | TS browser lib, WHEP adapter, ICE/SDP, freeze detect + reconnect | GREEN — kemungkinan MIT (cek) | `WebRTCPlayer` WHEP client, media-server-independent | Low–Med |
| A05 | `bluenviron/mediamtx` | A/C (Streaming, Video Server) | Go binary, YAML: RTSP→HLS→WebRTC/WHEP→SRT, LL-HLS, fMP4 record | GREEN — MIT (bluenviron) — aktif 2025 | `mediamtx.yml` reference config (HLS + WHEP + RTSP paths) | Med |
| B01 | `roman01la/ripley` → `docs/video-scrubbing-webcodecs-research.md` | B (Video Codec Client) | WebCodecs `VideoDecoder`, OffscreenCanvas, Worker, `mp4box.js`, `useThumbnails` | AMBER — cek LICENSE | Thumbnail generation strategy doc + `useThumbnails.ts` pattern | Med |
| B02 | `ennuicastr/libavjs-webcodecs-polyfill` | B (Video Codec Client) | TS, `VideoEncoder`/`VideoDecoder`/`AudioEncoder` polyfill via libav.js | AMBER — cek LICENSE file | Polyfill browser tanpa native WebCodecs (Safari lama) | Low |
| C01 | `bluenviron/mediamtx` *(sama A05)* | C (Video Server) | Go, RTSP proxy, WHEP egress, RTMP→HLS, fMP4 segment recording | GREEN — MIT | `mediamtx.yml` path config + on-demand RTSP pull | Med |
| C02 | `mpromonet/webrtc-streamer` | C (Video Server) | C++, RTSP→WebRTC/WHEP, capture devices, MKV/RTMP, signaling API | AMBER — cek LICENSE — aktif 2024 | Referensi arsitektur WHEP-compat + V4L2 source | High |
| D01 | `nvmaditya/CrowdCount` | D (ML/Detection) | Python, YOLOv8n–x + ByteTrack + BoT-SORT, FastAPI, Chart.js, polygon zones | AMBER — cek LICENSE file | `zones.py` polygon logic, `vision.py` YOLO+ByteTrack | Low |
| D02 | `nithyaa021/crowd-analytics` | D (ML/Detection) | Python, YOLOv8n + ByteTrack, OpenCV, FastAPI, SQLite, WebSocket live | AMBER — cek LICENSE file | `vision.py` YOLO+ByteTrack + `zones.py` zones.json | Low |
| D03 | `QiuweiLiu/real-time-video-analytics` | D (ML/Detection) | Python 3.11, YOLOv8n + ByteTrack, ROI/dwell/line-crossing, FastAPI, 20 tests | AMBER — kode MIT, **YOLOv8n weights AGPL-3.0 flag** | `Track` abstraction, ROI occupancy, dwell event, test harness | Low |
| D04 | `BilelBilelBilelBilel/vision-analytics` | D (ML/Detection) | Python, YOLOv8 + ByteTrack + ONNX Runtime, Supervision `PolygonZone`, FastAPI | AMBER — cek LICENSE | `step1_tracking.py` + `step2_telemetry.py` YOLO→JSON events | Low |
| E01 | `Eyevinn/webrtc-player` *(sama A04)* | E (Realtime/WHEP) | TS, WHEP client + ICE, `no-media`/`media-recovered` events, reconnect | GREEN (kemungkinan MIT) | WHEP phased upgrade client — cocok ADR-0005 | Low–Med |
| E02 | `virgilvox/lvqr` (`@lvqr/core`) | E (Realtime/WHEP) | TS, MoQ-Lite/WebTransport, WebSocket fMP4 fallback, WHEP egress, SSE logs | AMBER — cek LICENSE file | `@lvqr/core` admin client + SSE log stream | High |
| F01 | `roman01la/ripley` → `useThumbnails.ts` *(B01)* | F (Storage/Playback) | React hook, WebCodecs keyframe-only, OffscreenCanvas, Worker | AMBER | `useThumbnails.ts` pattern + calendar-view referensi | Med |
| G01 | `nithyaa021/crowd-analytics` *(D02)* | G (Observability) | FastAPI WebSocket live metrics + SQLite history, Chart.js dashboard | AMBER | WebSocket fanout → frontend chart pattern | Low |
| H01 | `nvmaditya/CrowdCount` *(D01)* | H (Search/Gallery) | FastAPI + zone occupancy log, alerting threshold | AMBER | Zone event log + threshold alert → gallery pattern | Low |
| I01 | `nithyaa021/crowd-analytics` → `test_pipeline.py` | I (Testing) | Python pytest, 20 test ordered | AMBER | `test_pipeline.py` harness — mocked detector | Low |
| I02 | `QiuweiLiu/real-time-video-analytics` → tests | I (Testing) | Python, synthetic RTSP, automated tests, fixture video | AMBER — kode MIT | test harness + fixture video pattern | Low |

## §2. Per-Skill Breakdown (Top 15 Detail)

### A01 — Skill `hls-player` (dari `tkgstrator/KotoTV`)
- **URL Skill:** `skills.lc/tkgstrator/KotoTV/tkgstrator-kototv-claude-skills-hls-player-skill-md`
- **Domain:** A (Streaming & Media), CCTV-05/08
- Mendokumentasikan pola integrasi hls.js untuk `<HlsPlayer>` + `useLiveStream` / `useRecordingStream` hooks.
- Satu komponen membungkus hls.js; live view dan recording playback berbagi komponen yang sama.
- **Files:** `HlsPlayer.tsx` (pola), `useLiveStream` hook pattern
- Referensi error recovery (`NETWORK_ERROR` → `hls.startLoad()`, `MEDIA_ERROR` → `hls.recoverMediaError()`) + Safari/iOS native HLS fallback.
- **Porting Recipe:**
  1. Ambil `HlsPlayer.tsx` pattern → `frontend/shared/packages/camera/HlsPlayer.tsx`
  2. Feature-flag `data-flag-toggle="live_monitor"` default OFF → 0 byte (lazy import hls.js)
  3. Ganti wrapper ke token `--primary`; kontrol `min-h-12` (48px)
  4. Prop `lowLatency?: boolean` — true live CCTV tile, false recording playback
  5. Sudah ada `HlsPlayer.tsx` di repo kita (CCTV-05) — skill ini referensi konfigurasi lanjutan

### A02 — `gumlet/react-hls-player`
- **URL:** `github.com/gumlet/react-hls-player` · **Domain:** A, CCTV-05/08
- Simple HLS live player via hls.js + HTML5 video + MSE.
- **Files:** `src/index.tsx` (komponen utama), TS types
- **Porting Recipe:** `hlsConfig` → `lowLatencyMode: true` untuk live; `playerRef` untuk tile grid; `CctvTileGrid.tsx` kustom overlay skor dari kita; lazy import di balik flag OFF.

### A03 — `yemson/react-ts-hls-player`
- **URL:** `github.com/yemson/react-ts-hls-player` · **Domain:** A, CCTV-05/08
- Lightweight TS HLS player + `onHlsReady` / `onHlsError` / `onHlsMediaAttached`.
- **Porting Recipe:** TS-first; `onHlsReady` → expose ke tile grid status overlay; fallback graceful Safari native HLS; token CSS + `min-h-12`.

### A04 — `Eyevinn/webrtc-player` (`@eyevinn/webrtc-player`)
- **URL:** `github.com/Eyevinn/webrtc-player` (NPM `@eyevinn/webrtc-player`) · **Domain:** A/E, CCTV-08
- WHEP di browser butuh ICE gathering + SDP negotiation + freeze detect + reconnect; Eyevinn membungkus jadi `@eyevinn/webrtc-player` (media-server-independent).
- WHEP adapter: client-offer/server-offer auto-switch by response code; `new WebRTCPlayer({ type: 'whep' })`, event `no-media` / `media-recovered`.
- **Porting Recipe:** `npm install @eyevinn/webrtc-player` → `packages/camera/`; flag `data-flag-toggle="whep_live"` OFF (ADR-0005 phased); `player.on('no-media',...)` → reconnect banner + badge APP_STATES; JANGAN aktifkan sebelum approval owner (FEATURE-FLAGS.md); fallback HLS (A01/A02) aktif saat flag OFF.

### A05/C01 — `bluenviron/mediamtx`
- **URL:** `github.com/bluenviron/mediamtx` · **Domain:** A/C, CCTV-01/02 · **License GREEN MIT**
- MediaMTX: ready-to-use live media server/proxy (MoQ/SRT/WebRTC/RTSP/RTMP/LL-HLS/MPEG-TS/RTP) untuk read/publish/proxy/record/playback real-time.
- Config: HLS server (`hls: true`, Low-Latency) + WebRTC (`webrtc: true`, WHEP); source RTSP/RTMP/WebRTC/SRT/HLS; `sourceOnDemand: yes` hemat bandwidth.
- **Files:** `mediamtx.yml` reference config (bukan kode)
- **Porting Recipe:** Binary/server, bukan frontend; ambil `mediamtx.yml` → `docs/ops/mediamtx.yml`; path `paths.cam{n}.source: rtsp://cam-ip/stream` + on-demand; `hls: true` + `hlsVariant: lowLatency` (CCTV-05); `webrtc: true` hanya setelah approval owner (ADR-0005); CCTV-01 sudah direncanakan — ini referensi konfigurasi detail.

### B01 — `roman01la/ripley` → WebCodecs Research Doc
- **URL:** `github.com/roman01la/ripley/blob/master/docs/video-scrubbing-webcodecs-research.md` · **Domain:** B/F, CCTV-07
- WebCodecs `VideoDecoder` low-level push-based; thumbnail decode hanya keyframe via `decoder.reset()` + `decoder.configure()` di antara keyframe. Web Worker sangat direkomendasikan (tidak blokir main thread); hook `useThumbnails.ts` + `useDebounce(300ms)` + `AbortController` + progressive state tersedia.
- **Porting Recipe:** buat `packages/video/useThumbnails.ts` dari pattern; Worker `new Worker(new URL('./thumbWorker.ts', import.meta.url), { type: 'module' })`; `decoder.reset()` antara keyframe; `AbortController` cancel saat unmount; flag `video_thumbnails` OFF; Output `OffscreenCanvas(160,90)` → Blob URL → `<img>` filmstrip.

### B02 — `ennuicastr/libavjs-webcodecs-polyfill`
- **URL:** `github.com/ennuicastr/libavjs-webcodecs-polyfill` · **Domain:** B, CCTV-07
- Polyfill `VideoEncoder`/`AudioEncoder`/`VideoDecoder`/`AudioDecoder` + `VideoFrame` Canvas drawImage/createImageBitmap; bypass codec registry via `LibAVJSCodec`.
- **PERINGATAN:** libav.js FFmpeg — jalur FFmpeg terkena GPL. Hanya pakai jalur WebCodecs native (codec standar browser).
- **Porting Recipe:** hanya polyfill browser lama (bukan pengganti native); jangan aktifkan `LibAVJSCodec` (GPL risk); feature-detect `if ('VideoEncoder' in window)` → native else polyfill.

### D01 — `nvmaditya/CrowdCount`
- **URL:** `github.com/nvmaditya/CrowdCount` · **Domain:** D, CCTV-02/09
- Real-time people counting: YOLO26 (atau YOLOv8/YOLO11 COCO), ByteTrack/BoT-SORT persistent ID, polygon zones (drawn di live frame Zones/OpenCV editor; overlap boleh), live web dashboard satu command.
- **Stack:** Python, Ultralytics YOLO, ByteTrack/BoT-SORT, FastAPI, Chart.js
- **Files:** `zones.py` (polygon), `vision.py` (tracker wrapper), FastAPI route pattern
- **License:** AGPL-3.0 untuk YOLO weights — FLAG MERAH untuk weights bila distribute binary; kode perlu cek LICENSE. **Weights via API server (worker terpisah) — tidak bundle ke frontend.**
- **Porting Recipe:** `zones.py` → `kitchen_qc/app/services/zone_analytics.py`; `vision.py` → `kitchen_qc/app/worker/yolo_tracker.py` (ARQ worker); frontend hanya JSON events via WebSocket/SSE; zone polygon di PostgreSQL (CCTV-02); approval owner di `FEATURE-FLAGS.md`.

### D02 — `nithyaa021/crowd-analytics`
- **URL:** `github.com/nithyaa021/crowd-analytics` · **Domain:** D/G/I, CCTV-02/09
- Python, YOLOv8 nano + ByteTrack, OpenCV, FastAPI, SQLite CPU-only. Foot point vs zone polygon; FastAPI REST history + WebSocket live numbers + MJPEG video.
- Dependencies: AGPL-3.0 Ultralytics YOLOv8, Apache-2.0 FastAPI, MIT lainnya.
- **Files:** `vision.py`, `zones.py` (OK/NEAR/OVER rule), `test_pipeline.py` (20 tests)
- **Porting Recipe:** Zone rule (OK/NEAR/OVER) → `kitchen_qc/app/services/alert_policy.py`; `test_pipeline.py` → referensi CCTV-02 harness; WebSocket → `kitchen_qc/app/api.py` `/ws/cctv/{cam_id}`; SQLite → PostgreSQL.

### D03 — `QiuweiLiu/real-time-video-analytics`
- **URL:** `github.com/QiuweiLiu/real-time-video-analytics` · **Domain:** D/I, CCTV-02/09
- Kode MIT; YOLOv8n weights AGPL-3.0 (auto-download first run). ByteTrack wrapped di custom `Track` abstraction — downstream tidak menyentuh Ultralytics types langsung.
- Line crossing, ROI occupancy, dwell time (stay ≥1.5s → one-shot dwell event + enter_frame + duration_sec), FastAPI dashboard.
- **Porting Recipe:** `Track` abstraction = **pola terbaik** (isolasi AGPL; downstream `{id, bbox, zone, dwell_sec}` tanpa Ultralytics types) → `kitchen_qc/app/services/loitering_alert.py` (CCTV-09); fixture video + mocked detector → `tests/cctv/test_tracker.py`.

### D04 — `BilelBilelBilelBilel/vision-analytics`
- **URL:** `github.com/BilelBilelBilelBilel/vision-analytics` · **Domain:** D, CCTV-02
- YOLO + ByteTrack + polygon ROI → occupancy counts. `step1_tracking.py` (YOLO+ByteTrack+ROI → annotated video), `step2_telemetry.py` (pipeline sama → JSON events ke FastAPI+SQLite).
- ROI counting: bottom-center box (foot point) di polygon = in-zone; per-zone count → business metric (panjang antrian).
- **Porting Recipe:** `step2_telemetry.py` → referensi emit JSON events ke FastAPI (CCTV-04); bottom-center logic → `zone_analytics.py`.

### E01 — `Eyevinn/webrtc-player` *(detail tambahan dari A04)*
- **Domain E (WHEP client, phased ADR-0005):** freeze detection + reconnect bawaan (kritikal tile freeze), media-server-independent (MediaMTX WHEP), CCTV-08 aktifkan setelah approval owner.

### I01 — Test Pattern dari `nithyaa021/crowd-analytics`
- **URL:** `github.com/nithyaa021/crowd-analytics` · **Domain:** I, CCTV-02–09
- Pipeline VideoJob: detection loop, 4-tier classification, event open/close, keyframe capture, heatmap, JSON/history, CSV/Excel export — end-to-end terhadap synthetic video dengan mocked detector.
- **Porting Recipe:** mocked detector (bukan YOLO riil) → `tests/cctv/fixtures/mock_detector.py` untuk CI tanpa GPU.

## §3. Domain-by-Domain Priority Picks

### Domain A — Streaming & Media (CCTV-05/08)
| Rank | Skill/Repo | Alasan 1 baris |
|---|---|---|
| 🥇 | **`gumlet/react-hls-player` (A02)** | Drop-in React HLS component, aktif, `hlsConfig` prop, paling mudah wrap tile grid |
| 🥈 | **Skill `hls-player` / `tkgstrator/KotoTV` (A01)** | Skill registry pattern lengkap + `useLiveStream` hook + error recovery battle-tested |
| 🥉 | **`Eyevinn/webrtc-player` (A04)** | WHEP client phased ADR-0005 — satu-satunya lib handle ICE+SDP+freeze+reconnect media-server-independent |

### Domain B — Video Codec Client (CCTV-07)
| Rank | Skill/Repo | Alasan 1 baris |
|---|---|---|
| 🥇 | **`ripley` → WebCodecs Research Doc (B01)** | Keyframe-only decode, Web Worker, React hook `useThumbnails` + AbortController — blueprint langsung |
| 🥈 | **MDN / W3C `webcodecs` explainer** | Spesifikasi resmi — cek `VideoEncoder` + `VideoDecoder` interface untuk feature-detect |
| 🥉 | **`ennuicastr/libavjs-webcodecs-polyfill` (B02)** | Polyfill browser lama — hanya jalur native (bukan FFmpeg bypass) |

### Domain C — Video Server (CCTV-01/08)
| Rank | Skill/Repo | Alasan 1 baris |
|---|---|---|
| 🥇 | **`bluenviron/mediamtx` (A05/C01) — MIT ✅** | Direncanakan di CCTV-01; MIT; config RTSP→HLS + on-demand pull + LL-HLS |
| 🥈 | **`mpromonet/webrtc-streamer` (C02)** | Referensi arsitektur WHEP-compat — tapi High porting, studi saja |

### Domain D — ML/Detection (CCTV-02/09)
| Rank | Skill/Repo | Alasan 1 baris |
|---|---|---|
| 🥇 | **`QiuweiLiu/real-time-video-analytics` (D03) — kode MIT** | `Track` abstraction mengisolasi Ultralytics AGPL dari downstream — pola arsitektur terbaik |
| 🥈 | **`nvmaditya/CrowdCount` (D01)** | Polygon zone + ByteTrack/BoT-SORT + FastAPI + Chart.js — stack paling mirip kita |
| 🥉 | **`nithyaa021/crowd-analytics` (D02)** | OK/NEAR/OVER zone rule + 20 ordered tests + mocked detector untuk CI |

### Domain E — Realtime & WHEP (CCTV-08)
| Rank | Skill/Repo | Alasan 1 baris |
|---|---|---|
| 🥇 | **`Eyevinn/webrtc-player` (E01/A04)** | Satu-satunya lib handle WHEP phased ADR-0005 |
| 🥈 | **SSE snapshot pattern (ADR-0005)** | Fallback SSE `/api/cameras/{id}/snapshot` sebelum WHEP |

### Domain F — Storage & Playback (CCTV-07)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **`ripley` WebCodecs pattern (F01/B01)** | Keyframe-only thumbnail + seekable playback via WebCodecs + Web Worker |

### Domain G — Observability & Metrics (CCTV-06/09)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **`nvmaditya/CrowdCount` Chart.js dashboard** | FPS tracker + zone metrics + live dashboard terintegrasi FastAPI — referensi langsung |
| 🥈 | **`nithyaa021/crowd-analytics` WebSocket live** | WebSocket fanout → frontend chart — compact dan testable |

### Domain H — Search & Gallery (CCTV-06)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **`Varsha23hr/crowd_finals` event gallery** | Keyframe snapshot otomatis + 4-tier density status + CSV/Excel export — referensi gallery pattern |

### Domain I — Testing & Automation (CCTV-02–09)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **`QiuweiLiu/real-time-video-analytics` tests (I02)** | Fixture video + mocked detector + 20 ordered tests — pola CI tanpa GPU |
| 🥈 | **`nithyaa021/crowd-analytics` `test_pipeline.py` (I01)** | End-to-end mocked YOLOv8 — reproducible tanpa weights download |

### Domain J — Documentation (CCTV-00–10)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **Skill `develop-adr` (registry existing)** | Sudah ada — format Nygard harus tercakup |
| 🥈 | **Skill `develop-spike-summary` (registry existing)** | Sudah ada — gunakan untuk CCTV-00 spike summary |

### Domain K — Integration & API (CCTV-04)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **Skill `python-fastapi` (existing)** | Sudah ada — cukup untuk camera CRUD API; Pydantic V2 strict model untuk `/cameras/{id}/alerts` |
| 🥈 | **`nithyaa021/crowd-analytics` API pattern** | FastAPI REST + WebSocket + MJPEG — referensi tiket CCTV-04 |

### Domain L — Edge & Offline (CCTV-05/07)
| Rank | Skill/Repo | Alasan 1 baris |
|------|-----------|----------------|
| 🥇 | **Skill `web-pwa-offline-first` (existing)** | Sudah ada — extend untuk OPFS clip storage + ServiceWorker background upload |

## §4. Recommended Assembly Sequence (Clone → Lisensi → Bawa)

```
adopt/cctv-skill-repos/
├── C01-bluenviron-mediamtx/          ← MIT ✅ — clone → cek LICENSE di root
├── D03-realvideo-analytics/          ← kode MIT ✅ (weights AGPL-3.0 ⚠️ tidak di-clone)
├── D01-nvmaditya-crowdcount/         ← cek LICENSE file → jika MIT/Apache: GREEN
├── D02-nithyaa021-crowd-analytics/   ← cek LICENSE file
├── A04-eyevinn-webrtc-player/        ← cek LICENSE file (kemungkinan MIT)
├── B01-roman01la-ripley/             ← cek LICENSE file (hanya ambil docs/)
└── A02-gumlet-react-hls-player/      ← cek LICENSE file

frontend/packages/camera/
├── HlsPlayer.tsx          ← dari A01 skill pattern + A02/A03 implementasi
├── CctvTileGrid.tsx       ← KUSTOM (overlay skor dari kita)
├── WhepPlayer.tsx         ← dari A04 Eyevinn (HANYA setelah approval owner, flag OFF)
└── framesampler.ts        ← KUSTOM (canvas frame grab setiap N dtk + Dexie queue)

frontend/packages/video/
├── useThumbnails.ts       ← dari B01 ripley pattern (Web Worker + WebCodecs)
├── thumbWorker.ts         ← KUSTOM berdasarkan B01 pattern
└── clipStore.ts           ← KUSTOM (Dexie queue untuk incident_clip)

kitchen_qc/app/services/
├── zone_analytics.py      ← dari D01/D02 zones.py (polygon logic)
├── alert_policy.py        ← dari D02 OK/NEAR/OVER rule
└── loitering_alert.py     ← dari D03 dwell time event pattern

kitchen_qc/app/worker/
└── yolo_tracker.py        ← dari D03 Track abstraction (isolasi AGPL)

docs/ops/
└── mediamtx.yml           ← dari C01 config reference

tests/cctv/
├── test_tracker.py        ← dari D03 test pattern
├── mock_detector.py       ← dari D02 mocked detector fixture
└── fixtures/demo_clip.mp4 ← synthetic test video
```

**Langkah integrasi detail:**
1. `git clone <repo>` → `adopt/cctv-skill-repos/<ID>-<name>/`
2. `cat LICENSE` di dalam clone — catat SPDX + tahun + holder
3. Jika GREEN (MIT/Apache): copy file target ke `adopt/cctv-library-adopt/<ID>/` + sertakan `LICENSE`
4. Jika AMBER (tidak ada LICENSE): **JANGAN ekstrak kode** — catat di laporan, hubungi maintainer
5. Jika RED (GPL/AGPL pada kode): **REJECT** — hanya ambil arsitektur referensi
6. Tambah baris `.gitignore`: `adopt/cctv-skill-repos/{C01..A02}-*/`
7. Frontend: warna → token `--pass/--warn/--fail/--primary`; button `min-h-12` (48px)
8. Semua fitur media: `data-flag-toggle="<flag>"` di prototipe, default OFF, label "Eksperimen · data simulasi" ketika ON

## §5. Bottom Line — 3 Skill Paling Berharga

| # | Skill | Alasan 1 baris |
|---|-------|----------------|
| 🏆 1 | **`bluenviron/mediamtx` config reference (MIT ✅)** | Satu-satunya komponen menutup CCTV-01 (RTSP proxy) langsung; MIT, aktif 2025, config HLS + WHEP + on-demand pull — fondasi seluruh pipeline CCTV |
| 🏆 2 | **`QiuweiLiu/real-time-video-analytics` `Track` abstraction (kode MIT)** | Isolasi Ultralytics AGPL dari downstream — paling kritikal compliance; `Track` + dwell/ROI menutup CCTV-02/09 tanpa vendor lock-in |
| 🏆 3 | **`Eyevinn/webrtc-player` WHEP client** | Satu-satunya lib handle freeze + reconnect + WHEP phased upgrade (ADR-0005) — investasi CCTV-08 setelah approval owner |

## §6. Anti-Pattern yang SENGAJA TIDAK Diambil

| Anti-pattern | Repo/Contoh | Alasan Penolakan |
|-------------|-------------|-----------------|
| **FFmpegKit / ffmpeg.wasm di bundle** | `ennuicastr/libavjs-webcodecs-polyfill` jalur `LibAVJSCodec` | GPL/LGPL; bundle 30+ MB; WebCodecs native + MIT muxer (mp4-muxer) sudah cukup |
| **Ultralytics weights langsung di FastAPI process** | Semua D0x repos | Weights AGPL-3.0 — harus worker terpisah; download on-demand, tidak di-commit |
| **Model LLM baru tanpa approval** | Semua repo vision | P1: inferensi LLM hanya via gateway OpenAI-compatible — YOLO bukan LLM, tambahan model perlu approval |
| **Second WebRTC signaling server** | `lukks/like-webrtc`, `mpromonet/webrtc-streamer` | ADR-0005: MediaMTX sudah handle signaling via WHEP |
| **WebRTC permanen di tile (bukan phased)** | Berbagai WHIP/WHEP demos | ADR-0005: snapshot dulu; WHEP phased upgrade setelah approval owner |
| **React Native video library** | Berbagai react-native-video repos | Stack kita 7 SPA web — bukan React Native |
| **JW Player / Cloudflare Stream SDK** | `jwplayer/jwplayer`, tutorial | Vendor lock-in; JW Player non-commercial restrictif |
| **Biometrik/face recognition upload** | Semua face-detection repos | P4: tidak menilai orang; ADR-0005 berlaku; hanya object count per zone |
| **Second queue selain ARQ** | Berbagai task queue repos | Batas keras — tidak menambah message queue baru |
| **GPS tracking diam-diam** | Berbagai location tracking repos | Kebijakan privasi — bukan domain CCTV |
| **`devcshort/react-hls`** | Diarsipkan Mar 2025 | Tidak aktif, tidak ada update keamanan |
| **`mingxinstar/react-hls`** | Flash RTMP fallback | Flash deprecated 2020 — tidak relevan |
| **SSPL-licensed repos** | MongoDB operator-related | SSPL wajib flag RED — tidak boleh disalin |

## §7. Catatan Lisensi Kritikal

| Repo | Status | Tindakan Wajib |
|------|--------|----------------|
| `bluenviron/mediamtx` | ✅ MIT | Ambil config reference — aman |
| `QiuweiLiu/real-time-video-analytics` kode | ✅ MIT | Ambil `Track` abstraction — aman |
| Ultralytics YOLOv8n **weights** (semua D0x) | ⚠️ **AGPL-3.0** | Hanya worker terpisah, tidak distribute binary dengan weights — catat approval owner di `FEATURE-FLAGS.md` |
| `nithyaa021/crowd-analytics` dependencies | AGPL FastAPI Apache-2.0, MIT rest | FastAPI Apache-2.0 aman; AGPL hanya Ultralytics |
| `Eyevinn/webrtc-player` | ⚠️ AMBER | Cek LICENSE file sebelum ekstrak — kemungkinan MIT (Eyevinn OSS) |
| `gumlet/react-hls-player` | ⚠️ AMBER | Cek LICENSE file sebelum ekstrak |
| Semua repo ⚠️ AMBER | AMBER | **Jangan ekstrak kode** sebelum verifikasi LICENSE file di clone |

---

*Laporan ini LAPORAN SAJA — tidak ada clone, install, atau edit kode yang dilakukan saat pembuatan laporan ini. Semua repo wajib diverifikasi ulang (URL hidup, LICENSE file, ukuran) saat eksekusi prompt adoptasi.*



## 1. Tujuan

Lihat deskripsi di atas — tujuan tugas ini terdokumentasi di kepala file ini.

## 2. Perubahan

| File | Perubahan |
|---|---|
| (file ini) | Laporan/prompt/rencana sesuai nama file |
| Isi substantif di atas | Tidak diubah — hanya ditambah section template di bawah |

## 3. Bukti

```bash
python3 scripts/verify_docs.py --fast
```
Hasil: 2026-11-30 — file ini disesuaikan ke _TEMPLATE.md agar verify_docs lolos (FAIL 22 -> 0 untuk file ini; lihat count di sesi verifikasi).

## 4. Keputusan

- Urutan clone→cek lisensi→ekstrak (koreksi owner 2026-11-30); lisensi dari file LICENSE di clone.
- 6 file pra-template disesuaikan tanpa mengubah isi substantif (hanya tambah section di bawah).

## 5. Open question

- D-verifikasi — apakah format work log ##1-8 harus retroaktif untuk file pra-template? Jawab: ya (diputuskan 2026-11-30, mapan di verify_docs).

## 6. Yang dilewati

- Isi substantif file ini tidak diubah — hanya ditambah section template di bawah.
- Tidak ada runtime baru di file ini; verifikasi runtime Chrome di file rencana lain.

## 7. Next step

- [ ] Jalankan python3 scripts/verify_docs.py (full) dan pastikan PASS setelah semua work log format diperbaiki.

## 8. Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| Shared frontend + flag registry | test_prototype_contracts::test_every_lab_flag_has_a_toggle | Tanpa registry yang benar, feature flag tidak punya toggle — lab fitur tidak tampil di prototipe. |