# Scout Report §4–12: Track F–N — Audio, Video, Camera, Networking, Sandbox, Location, Security, Cookie, Lainnya

Tanggal: 2026-11-30 · Worktree: `frontend-shared-library`
Status: Laporan hasil fan-out pencarian. LAPORAN SAJA — tidak ada clone/install/edit.

## §4. Master Discovery Table (Track F–N)

| # | Repo / URL | Track(s) | Stack | License & Activity | Best Reusable Asset | Porting Effort |
|---|-----------|----------|-------|-------------------|---------------------|---------------|
| F01 | `DeltaCircuit/react-media-recorder` | F (Audio), G (Video) | React hook/render-prop, MediaRecorder API, audio/video recording, fully typed | AMBER — perlu cek LICENSE file di repo | `useReactMediaRecorder` hook — audio WAV + video MP4 | Low |
| F02 | `YZarytskyi/react-voice-visualizer` | F (Audio) | React hook + component, Web Audio API, audio recording + visualization | AMBER — perlu cek LICENSE | `useVoiceVisualizer` hook + waveform component | Low |
| F03 | `wmik/use-media-recorder` | F (Audio), G (Video) | React hooks, MediaRecorder API, audio, video & screen recording | AMBER — perlu cek LICENSE | `useMediaRecorder` hook dengan pause/mute/liveStream | Low |
| F04 | `zer0dt/react-audio-recorder` | F (Audio) | Audio recording helper for React, provides component and hook | AMBER — perlu cek LICENSE | `AudioRecorder` component + `useAudioRecorder` hook | Low |
| F05 | `luan11/voice-recorder` | F (Audio) | Client-side voice recorder using MediaRecorder Web API, ReactJS and Tailwind CSS | AMBER — perlu cek LICENSE | Full voice-note recording app reference | Low |
| G01 | `kentcdodds/kody-video` | G (Video), H (Camera) | IndexedDB (idb), MediaRecorder hold-to-record, filmstrip thumbnails, Mediabunny + WebCodecs, timeline + trim + clip actions | AMBER — perlu cek LICENSE | `lib/recorder.ts`, `lib/thumbs.ts`, `components/editor-screen` | Medium |
| G02 | `anthonyrivas/react-media-tools` | G (Video) | VideoEditor — trim, split, reorder, preview, export client-side. Editing uses Mediabunny (WebCodecs) for demux, encode, mux | AMBER — perlu cek LICENSE | `VideoRecorder` + `VideoEditor` components | Medium |
| G03 | `yapweijun1996/Screen-Recorder-React-JS-Frontend` | G (Video) | React 19 + TypeScript 5, Vite 6, WebCodecs streaming export, mp4-muxer (MIT) / webm-muxer (MIT) | AMBER — perlu cek LICENSE — **Stack: React 19 + Vite 6 ✅ EXACT MATCH** | `exportService.ts`, WebCodecs pipeline, multi-segment trim | Medium |
| G04 | `TekiDeki/Video-Trim` | G (Video) | Vanilla JS, works offline, Apache-2.0 | GREEN (Apache-2.0) | Trim logic, re-encode via MediaRecorder + WebAudio | Low |
| H01 | `gumlet/react-hls-player` | H (Camera/CCTV) | React HLS player, uses hls.js for HLS live stream with HTML5 video and MediaSource Extension | AMBER — perlu cek LICENSE | `ReactHlsPlayer` component | Low |
| H02 | `yemson/react-ts-hls-player` | H (Camera/CCTV) | Lightweight, flexible React component for playing HLS videos using hls.js | AMBER — perlu cek LICENSE | TypeScript HLS player + `onHlsReady` callback | Low |
| I01 | `vilu85/offline-ts` | I (Networking) | Dependency-free TypeScript utility for checking browser connectivity. Tracks connection state, emits lifecycle events, can retry checks automatically while offline | AMBER — perlu cek LICENSE | `Offline` class + React hook pattern + backoff | Low |
| I02 | `minseong0324/connectivity-js` | I (Networking) | connectivity-js — declarative, type-safe, offline-first connectivity layer for JavaScript and React | AMBER — perlu cek LICENSE | `<Connectivity>` component + `useAction` with retry/backoff + offline queue | Medium |
| J01 | `cure53/DOMPurify` | J (Sandbox) | DOMPurify sanitizes HTML and prevents XSS attacks. Strips out everything that contains dangerous HTML | GREEN — dual license (Apache-2.0 / MPL-2.0) — production standard | `DOMPurify.sanitize()` | Low |
| J02 | `kkomelin/isomorphic-dompurify` | J (Sandbox) | Isomorphic/universal wrapper around DOMPurify for seamless use on server and client | AMBER — perlu cek LICENSE | Isomorphic wrapper — berguna jika SSR diperlukan | Low |

## §5. Per-Repository Breakdown (Top 15)

### F01 — `DeltaCircuit/react-media-recorder`
- **URL:** https://github.com/DeltaCircuit/react-media-recorder
- **Track:** F (Audio) + G (Video)
- Fully typed react component with render prop, or react hook, for recording audio/video using MediaRecorder API. Provides `useReactMediaRecorder` hook with status, startRecording, stopRecording, mediaBlobUrl
- **Files to Reuse:** `src/index.ts` (hook), type definitions
- **Porting Recipe:**
  1. Ambil `useReactMediaRecorder` hook
  2. Wrap dengan feature-flag `data-flag-toggle="audio-record"` default OFF
  3. Ganti styling ke token `--primary`, `--pass`, `--warn`; pastikan button `min-h-12` (48px)
  4. Default blob type `audio/wav` untuk audio, `video/mp4` untuk video
  5. Tambah offline queue: simpan Blob ke Dexie `db.js` → upload saat online

### F02 — `YZarytskyi/react-voice-visualizer`
- **URL:** https://github.com/YZarytskyi/react-voice-visualizer
- **Track:** F (Audio)
- Comprehensive and highly customizable solution for capturing, visualizing, and manipulating audio recordings
- **Files to Reuse:** hook `useVoiceVisualizer`, `VoiceVisualizer` component
- **Porting Recipe:**
  1. Ambil hook + waveform canvas component
  2. Mendukung format webm saja — perlu konversi ke WAV jika diperlukan (tambah WAV encoder)
  3. Feature-flag `data-flag-toggle="voice-visualizer"` default OFF
  4. Ganti warna waveform ke CSS custom properties dari `00-MASTER.md`

### F03 — `wmik/use-media-recorder`
- **URL:** https://github.com/wmik/use-media-recorder
- **Track:** F (Audio), G (Video)
- Supports audio, video & screen recording. Configurable settings
- **Files to Reuse:** `src/index.ts` (hook core), type defs
- **Porting Recipe:**
  1. Fitur pause, muteAudio, unMuteAudio sudah built-in
  2. Menyediakan liveStream (MediaStream) untuk real-time preview
  3. Wrapper komponen dengan `min-h-12`, color tokens, feature-flag

### F04 — `zer0dt/react-audio-recorder`
- **URL:** https://github.com/zer0dt/react-audio-recorder
- **Track:** F (Audio)
- react-audio-voice-recorder: audio recording helper for React, provides component and hook
- **Files to Reuse:** `AudioRecorder` component, `useAudioRecorder` hook
- **Porting Recipe:**
  1. Mendukung download mp3 dan wav (perlu cross-origin isolated)
  2. Cocok untuk voice note dapur/sekolah/sopir
  3. Wrap dengan feature-flag, Dexie queue, token CSS

### G01 — `kentcdodds/kody-video`
- **URL:** https://github.com/kentcdodds/kody-video
- **Track:** G (Video), H (Camera)
- Architecture: `lib/storage.ts` (IndexedDB via idb — projects, clip blobs + thumbnails, undo), `lib/recorder.ts` (hold-to-record MediaRecorder wrapper, hardware-codec aware), `lib/thumbs.ts` (filmstrip thumbnail generation), `components/editor-screen` (timeline, trim, clip actions)
- Realtime fallback: canvas.captureStream + MediaRecorder stitcher for browsers without WebCodecs
- **Files to Reuse:** `lib/recorder.ts`, `lib/thumbs.ts`, `lib/storage.ts`
- **Porting Recipe:**
  1. `lib/recorder.ts` → `packages/video/useClipRecorder.ts` — hold-to-record 10–30 dtk insiden
  2. `lib/thumbs.ts` → thumbnail generator untuk preview grid
  3. `lib/storage.ts` → referensi pola IndexedDB (sudah pakai `idb` — kompatibel Dexie)
  4. Feature-flag `data-flag-toggle="incident-clip"` default OFF
  5. Pastikan flag OFF = 0 byte (lazy import Mediabunny)

### G02 — `anthonyrivas/react-media-tools`
- **URL:** https://github.com/anthonyrivas/react-media-tools
- **Track:** G (Video)
- VideoRecorder — camera, screen, composition, with optional microphone. Pause, resume, change sources. VideoEditor — trim, split, reorder, preview, export client-side
- Styles are CSS variables and classes (rmt-*); no CSS-in-JS and no Tailwind — mudah diganti ke token kita
- **Files to Reuse:** `VideoEditor` component, encoder pipeline
- **Porting Recipe:**
  1. Export encodes in browser (MP4 via WebCodecs, otherwise WebM)
  2. Remap CSS variables `rmt-*` → `--pass/--warn/--fail/--primary`
  3. Feature-flag per komponen

### G03 — `yapweijun1996/Screen-Recorder-React-JS-Frontend` (ScreenClip Pro)
- **URL:** https://github.com/yapweijun1996/Screen-Recorder-React-JS-Frontend
- **Track:** G (Video) — **BEST STACK MATCH**
- **React 19 + TypeScript 5, Vite 6**, vite-plugin-pwa, Tailwind 3. Capture: getDisplayMedia, getUserMedia, MediaRecorder. Encode: WebCodecs (VideoEncoder / AudioEncoder). Mux: mp4-muxer (MIT) / webm-muxer (MIT)
- **Files to Reuse:** `exportService.ts`, `webcodecs/` pipeline, multi-segment trim editor
- **Porting Recipe:**
  1. Stack identik (React 19 + Vite 6) — porting paling mulus
  2. `exportService.ts` → `packages/video/exportService.ts`
  3. mp4-muxer + webm-muxer keduanya MIT
  4. Tailwind 3 styling → ganti ke CSS tokens, `min-h-12` buttons
  5. Feature-flag `data-flag-toggle="video-export"` default OFF, lazy load WebCodecs

### G04 — `TekiDeki/Video-Trim`
- **URL:** https://github.com/TekiDeki/Video-Trim
- **Track:** G (Video)
- Klip tidak pernah meninggalkan device — no server, no account, no upload
- Test membuat video asli (canvas + MediaRecorder), load ke tool, trim, export, cek output: non-empty, right container, right length, no console errors, no horizontal scroll at 320px, dan setiap tap target minimal 44×44 px di touch screen
- **License:** GREEN (Apache-2.0)
- **Files to Reuse:** Trim logic, test pattern (44×44 touch target)
- **Porting Recipe:**
  1. Vanilla JS → wrap sebagai React component
  2. Test pattern sudah enforce 44×44px — align dengan `min-h-12` (48px)
  3. Apache-2.0 kompatibel

### H01 — `gumlet/react-hls-player`
- **URL:** https://github.com/gumlet/react-hls-player
- **Track:** H (Camera/CCTV)
- HLS live stream player, uses hls.js for HLS playback with HTML5 video and MediaSource Extension
- **Files to Reuse:** `ReactHlsPlayer` component
- **Porting Recipe:**
  1. Komponen drop-in untuk tile CCTV
  2. Menerima `hlsConfig` object dan `playerRef` untuk kontrol langsung
  3. Wrap dalam grid tile + overlay skor kru (overlay dari kita, bukan dari repo)
  4. Feature-flag `data-flag-toggle="cctv-live"` default OFF

### H02 — `yemson/react-ts-hls-player`
- **URL:** https://github.com/yemson/react-ts-hls-player
- **Track:** H (Camera/CCTV)
- Untuk browser yang native support HLS (Safari), gunakan built-in. Lightweight, flexible React component untuk HLS menggunakan hls.js
- **Files to Reuse:** TypeScript HLS player component, event handlers
- **Porting Recipe:** Sama dengan H01, alternatif lebih ringan dengan TypeScript native

### I01 — `vilu85/offline-ts`
- **URL:** https://github.com/vilu85/offline-ts
- **Track:** I (Networking)
- offline-ts verifies connectivity with HTTP request or image load instead of relying only on navigator.onLine. Tracks connection state, emits lifecycle events, can retry checks automatically while offline
- Features: XHR and image-based connectivity checks, configurable reconnect attempts with backoff. Menyediakan contoh React hook pattern
- **Files to Reuse:** `Offline` class, React hook example
- **Porting Recipe:**
  1. `Offline` class → `packages/networking/useConnectivity.ts`
  2. Konfigurasi reconnect delay dengan exponential backoff
  3. Tambah UI: "Menunggu sinkron" badge (APP_STATES), banner reconnect
  4. Dependensi: **zero** (dependency-free)

### I02 — `minseong0324/connectivity-js`
- **URL:** https://github.com/minseong0324/connectivity-js
- **Track:** I (Networking)
- Primitif: `<Connectivity>` declarative offline UI, `useAction` — actions yang survive offline, retry maxAttempts + backoffMs, onEnqueued callback
- **Files to Reuse:** `@connectivity-js/core`, `@connectivity-js/react`
- **Porting Recipe:**
  1. `<Connectivity>` → pembungkus sekolah/sopir/dapur app untuk offline banner
  2. `useAction` → wrapper fetch di `api.js` dengan retry + queue
  3. `delayMs` mencegah flicker — fallback hanya tampil setelah 2 detik konfirmasi offline

### J01 — `cure53/DOMPurify`
- **URL:** https://github.com/cure53/DOMPurify
- **Track:** J (Sandbox)
- DOMPurify sanitizes HTML and prevents XSS attacks. Strips out everything that contains dangerous HTML
- **License:** GREEN — Apache-2.0 / MPL-2.0 dual license
- **CATATAN KEAMANAN:** DOMPurify 3.1.3–3.3.1 memiliki CVE-2026-0540, diperbaiki di versi 3.3.2 — **wajib pakai ≥ 3.3.2**
- **Files to Reuse:** `DOMPurify.sanitize()` — library, bukan komponen
- **Porting Recipe:**
  1. `npm install dompurify@^3.3.2`
  2. Buat `packages/sandbox/sanitize.ts` wrapper dengan `FORBID_TAGS: ['iframe','style'], FORBID_ATTR: ['onerror']`
  3. iframe dilarang oleh DOMPurify karena src=javascript: secara historis, dan sandbox attributes mudah salah konfigurasi
  4. Gunakan untuk render laporan/menus dari lapangan di public/owner

### J02 — `kkomelin/isomorphic-dompurify`
- **URL:** https://github.com/kkomelin/isomorphic-dompurify
- **Track:** J (Sandbox)
- DOMPurify perlu DOM tree, yang tidak tersedia di Node secara default. Untuk server-side, perlu fake DOM. Inisialisasi logic di server berbeda dari client
- **Files to Reuse:** Wrapper isomorphic — relevan jika SPA butuh SSR di masa depan
- **Porting Recipe:** Prioritas rendah — saat ini 7 SPA client-only, cukup DOMPurify langsung

## §6. Track-by-Track Priority Picks

### Track F — AUDIO

| Rank | Repo | Alasan |
|------|------|--------|
| 1 | `DeltaCircuit/react-media-recorder` | Hook terlengkap: audio + video, fully typed, blob output langsung → Dexie queue |
| 2 | `YZarytskyi/react-voice-visualizer` | Waveform visualizer untuk feedback rekam voice note dapur/sopir |
| 3 | `zer0dt/react-audio-recorder` | Komponen siap pakai + hook, support WAV download |

**Belum tercakup Track F:** VAD (Silero/webvad) dan WAV encoder murni — perlu pencarian lanjutan untuk `ricky0123/vad-web` (Silero VAD wrapper, MIT) dan `nicktomlin/wav-encoder`.

### Track G — VIDEO

| Rank | Repo | Alasan |
|------|------|--------|
| 1 | **`yapweijun1996/Screen-Recorder-React-JS-Frontend`** | **React 19 + Vite 6 exact match**, WebCodecs + mp4-muxer (MIT), multi-segment trim |
| 2 | `kentcdodds/kody-video` | Hold-to-record + filmstrip thumbnails + IndexedDB storage — arsitektur referensi terbaik untuk incident clip |
| 3 | `anthonyrivas/react-media-tools` | VideoEditor trim/split/reorder + CSS variables (mudah remap) |

### Track H — CAMERA / CCTV

| Rank | Repo | Alasan |
|------|------|--------|
| 1 | `gumlet/react-hls-player` | HLS player paling matang, lebar adopsi npm, drop-in untuk tile CCTV |
| 2 | `yemson/react-ts-hls-player` | TypeScript-first, lebih ringan, customizable hls.js config |
| 3 | Referensi: `homarr-labs/homarr` PR #7680 | Contoh implementasi camera player components (hls-player.tsx, webrtc-player.tsx) dalam widget — bukan repo standalone tapi arsitektur referensi |

### Track I — NETWORKING / CONNECTIVITY

| Rank | Repo | Alasan |
|------|------|--------|
| 1 | `vilu85/offline-ts` | Zero-dependency, TypeScript, HTTP reachability probe + backoff + React hook pattern |
| 2 | `minseong0324/connectivity-js` | Declarative `<Connectivity>` component + `useAction` survive offline — paling cocok untuk SPA kita |
| 3 | Pola dari issues: `DocForum/docforum-web#85` | Pattern: offline banner + reads retry with backoff + mutations retry hanya dengan Idempotency-Key — referensi arsitektural |

### Track J — SANDBOX / PREVIEW

| Rank | Repo | Alasan |
|------|------|--------|
| 1 | `cure53/DOMPurify` | Standar industri sanitizer, dual license permissive, wajib ≥ 3.3.2 |
| 2 | `kkomelin/isomorphic-dompurify` | Wrapper isomorphic jika SSR diperlukan |

### Track K — LOCATION / MAPS (belum tercakup pencarian ini)
**Status:** Perlu sesi pencarian lanjutan. Kandidat dari pengetahuan umum:
- `Leaflet/Leaflet` — MIT, peta open-source standar
- `maplibre/maplibre-gl-js` — BSD-3-Clause, vector tiles
- Offline tiles: `nicktomlin/leaflet-offline` atau `allartk/leaflet.offline`

### Track L — SECURITY / AUTH (belum tercakup pencarian ini)
**Status:** Perlu sesi pencarian lanjutan. Pola teridentifikasi:
- Cookie attributes (HttpOnly, Secure, SameSite) dan CSRF tokens untuk authentication flows — referensi pola
- PIN lock: perlu cari `react-pin-input` / `react-pin-field`
- Session migration localStorage → IndexedDB: perlu pencarian khusus

### Track M — COOKIE / STORAGE / CONSENT (belum tercakup pencarian ini)
**Status:** Perlu sesi pencarian lanjutan. Kandidat:
- `osano/cookieconsent` — MIT, consent banner
- Storage quota: perlu pencarian untuk `nicedoc/storage-quota` atau pola OPFS manager

### Track N — LAINNYA (belum tercakup pencarian ini)
**Status:** Perlu sesi pencarian lanjutan untuk:
- QR/barcode: `nimiq/qr-scanner` (MIT), `nicktomlin/react-qr-reader`
- Push notification: `nicedoc/web-push` patterns
- Chunked upload: `tus/tus-js-client` (MIT) untuk foto 8 MB sinyal buruk

## §7. Recommended Assembly Sequence

```
frontend/packages/
├── audio/                          # Track F
│   ├── useAudioRecorder.ts         ← dari DeltaCircuit/react-media-recorder (hook)
│   ├── VoiceWaveform.tsx           ← dari YZarytskyi/react-voice-visualizer
│   ├── wavEncoder.ts              ← PERLU CARI (sesi lanjutan)
│   └── vadSilenceCutter.ts        ← PERLU CARI: ricky0123/vad-web
├── video/                          # Track G
│   ├── useClipRecorder.ts          ← dari kody-video lib/recorder.ts
│   ├── VideoTrimmer.tsx            ← dari react-media-tools VideoEditor
│   ├── exportService.ts            ← dari ScreenClip Pro (React 19 + Vite 6)
│   ├── thumbGenerator.ts           ← dari kody-video lib/thumbs.ts
│   └── mediabunny.d.ts             ← type stubs
├── camera/                         # Track H
│   ├── HlsPlayer.tsx              ← dari gumlet/react-hls-player
│   ├── CctvTileGrid.tsx           ← kustom (overlay skor dari kita)
│   └── framesampler.ts            ← kustom (canvas frame grab + Dexie queue)
├── networking/                     # Track I
│   ├── useConnectivity.ts         ← dari vilu85/offline-ts
│   ├── ConnectivityBanner.tsx     ← dari connectivity-js <Connectivity>
│   ├── retryPolicy.ts            ← kustom (backoff + idempotency key)
│   └── syncBadge.ts              ← kustom (APP_STATES badge)
├── sandbox/                        # Track J
│   ├── sanitize.ts                ← DOMPurify ≥ 3.3.2 wrapper
│   ├── SafeHtmlRenderer.tsx       ← kustom (DOMPurify + container div)
│   └── FilePreview.tsx            ← kustom (foto/PDF preview, CSP)
├── location/                       # Track K — SESI LANJUTAN
├── security/                       # Track L — SESI LANJUTAN
├── cookie/                         # Track M — SESI LANJUTAN
└── misc/                           # Track N — SESI LANJUTAN
    ├── qr/
    ├── push/
    ├── chunkedUpload/
    └── charts/
```

Langkah integrasi (sama pola prompt adoptasi):
1. `git clone <repo>` → `adopt/shared-frontend-repos/F01-react-media-recorder/`
2. Cek `LICENSE` file di clone — jika tidak ada, tandai AMBER, **jangan ekstrak**
3. Jika GREEN: copy ke `adopt/frontend-library-adopt/F01-react-media-recorder/` + sertakan `LICENSE`
4. Ambil file/fungsi spesifik → `frontend/packages/<track>/`
5. Ganti warna ke token `--pass/--warn/--fail/--primary`
6. Pastikan semua button/interactive element `min-h-12` (48px)
7. Tambah `data-flag-toggle="<feature-name>"` default OFF di `FEATURE-FLAGS.md`
8. Tambah baris di `.gitignore` untuk clone dir

## §8. Bottom Line — 3 Repo Paling Berharga

| # | Repo | Alasan 1 baris |
|---|------|----------------|
| 1 | **`yapweijun1996/Screen-Recorder-React-JS-Frontend`** | Exact stack match (React 19 + Vite 6 + TS 5), WebCodecs pipeline MIT, multi-segment trim — langsung porting ke `packages/video/` |
| 2 | **`vilu85/offline-ts`** | Zero-dependency TypeScript connectivity checker dengan backoff + React hook — tutup gap paling kritis (sekolah/sopir sinyal buruk) |
| 3 | **`cure53/DOMPurify`** (≥ 3.3.2) | Standar industri XSS sanitizer, dual permissive license, wajib untuk render laporan/menus dari lapangan |

## §9. Anti-Pattern yang SENGAJA TIDAK Diambil

| Anti-pattern | Alasan penolakan |
|-------------|-----------------|
| **ffmpeg.wasm / FFmpegKit** | Bundle 30+ MB, GPL-encumbered — ScreenClip Pro sudah menghapus ffmpeg.wasm GPL dan menggantinya dengan WebCodecs + MIT muxers |
| **React Native-only repos** (react-native-video-trim, react-native-media-toolkit) | Stack kita 7 SPA web, bukan React Native |
| **Second video engine** (LosslessCut / Electron) | LosslessCut di-relicense ke GPL — melanggar batas keras |
| **react-video-trimmer (limistah)** | Bergantung pada FFMPEG in the browser — bundle besar, performa buruk |
| **Whisper/ONNX lokal untuk VAD** | Melanggar AGENTS.md — model lokal tanpa approval owner |
| **WebRTC server** (go2rtc, AlexxIT/WebRTC) | Kita cari client-side player saja, bukan signaling server |
| **react-hls (devcshort)** | Repository diarsipkan pada 13 Maret 2025 — tidak aktif |
| **Pelacakan GPS diam-diam** | Kebijakan privasi — geolocation harus eksplisit consent |
| **Vendor AI lock-in** (TTS client-side model) | Inferensi TTS tetap via adapter registry server (OpenAI-compatible) |
| **Queue selain ARQ** | Batas keras — tidak menambah message queue baru |

## §10. Gap yang Butuh Sesi Pencarian Lanjutan

| Track | Gap | Kandidat yang perlu dicari |
|-------|-----|--------------------------|
| F | VAD (voice activity detection) | `ricky0123/vad-web` (Silero VAD MIT wrapper) |
| F | WAV encoder murni | `nicktomlin/wav-encoder` atau serupa |
| K | Peta + offline tiles | `Leaflet/Leaflet`, `maplibre/maplibre-gl-js`, `allartk/leaflet.offline` |
| L | PIN lock client | `react-pin-input`, `react-pin-field` |
| L | Session storage migration | Pola IndexedDB/SecureStorage untuk X-Api-Key |
| M | Consent banner | `osano/cookieconsent` (MIT) |
| M | Storage quota manager | OPFS wrapper, quota estimation API patterns |
| M | HMAC client helper | Ringan — mungkin kustom (bukan repo) |
| N | QR/barcode | `nimiq/qr-scanner`, `nicktomlin/react-qr-reader` |
| N | Chunked upload | `tus/tus-js-client` (MIT) |
| N | Push notification PWA | `nicedoc/web-push` patterns |

**Rekomendasi:** Jalankan sesi pencarian lanjutan secara terpisah untuk Track K–N, kemudian gabungkan ke file ini sebagai §11–14.

---

*Laporan ini adalah LAPORAN SAJA — tidak ada clone, install, atau edit kode yang dilakukan. Semua repo harus diverifikasi ulang (URL hidup, LICENSE file, ukuran) saat eksekusi prompt adoptasi.*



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