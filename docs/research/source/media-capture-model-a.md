# Sumber — jawaban model A: pipeline rekam video inspeksi (WebCodecs)

Disalin 2026-11-27 dari jawaban model frontier. **Bukan bukti**; verifikasi di
[`../MEDIA-CAPTURE-REUSE.md`](../MEDIA-CAPTURE-REUSE.md) §2. Klaim keliru ditandai `→`.

Konteks prompt: klip inspeksi 10–30 dtk, offline-first, tanpa bundler, tablet Android menengah.

## Tabel kandidat

| Repo | Yang diberi | Lisensi | Terakhir | Statis | Berat | Fit | Yang masih ditulis |
|---|---|---|---|---|---|---|---|
| `github.com/Vanilagy/mediabunny` | Toolkit WebCodecs: mux/demux MP4/WebM/MOV, `StreamTarget` chunk, encode HW | MPL-2.0 | Nov 2026 v1.66.4 | ya, `dist/bundles/mediabunny.min.mjs` | ~5 KB gzip tree-shaken (klaim) | 5 | getUserMedia 720p, timer, sampler `VideoFrame`, writer IndexedDB, sidecar JSON |
| `github.com/jakearchibald/idb-keyval` | IndexedDB key-value promise-based, simpan `Blob`/`Uint8Array` | Apache-2.0 | 2025–2026 v6.3.0 | ya, ESM | 0,6 KB | 5 | skema kunci chunk, reassembly blob |
| `github.com/dexie/Dexie.js` | Wrapper IndexedDB berindeks, `bulkPut`, blob | Apache-2.0 | Okt 2026 v4.4.7 | ya, ESM | tidak diketahui | 4 | definisi tabel + seluruh capture |
| `github.com/dmnsgn/canvas-record` | Rekaman canvas 2D/WebGL/WebGPU → MP4/WebM | MIT | 13 Nov 2026 | ya | tidak diketahui | 3 | menyalin kamera ke canvas tiap frame (overhead GPU), thumbnail, chunking |
| `github.com/gpac/mp4box.js` | Parser/fragmenter MP4, sample extractor | BSD-3-Clause | 19 Jun 2026 v2.4.1 | ya, `.min.mjs` | tidak diketahui | 3 | pipeline `VideoEncoder` penuh + tabel sample ISO BMFF |
| `github.com/Vanilagy/mp4-muxer` | Muxer MP4 WebCodecs | MIT | 2025 (**deprecated**, digantikan mediabunny) | ya | tidak diketahui | 2 | encoder loop, thumbnail, IndexedDB, UI |
| `github.com/Vanilagy/webm-muxer` | Muxer WebM | MIT | 2 Jul 2025 (**deprecated**) | ya | tidak diketahui | 2 | sama + WebM, bukan MP4 |
| `github.com/sb2702/webcodecs-utils` | Helper bitrate/codec string/polyfill | tidak ada LICENSE → | 2026 | sebagian (TS, butuh build) | tidak diketahui | 2 | muxing, thumbnail, IndexedDB, UI |
| `github.com/reloru/GitFrame` | Aplikasi ekstraktor frame mobile-first | tidak ada LICENSE → | Nov 2026 | tidak (app + Worker) | tidak diketahui | 2 | capture, muxing, storage; mencabut logika dari UI |
| `github.com/dinoosauro/video-frame-extractor` | PWA ekstraktor frame | MIT | tidak diketahui | tidak (Vite app) | tidak diketahui | 2 | capture, muxing, storage |
| `github.com/chrisguttandin/extendable-media-recorder` | Ponyfill `MediaRecorder` + encoder audio kustom | MIT | 22 Agu 2026 v9.2.40 | sebagian (ESM npm) | tidak diketahui | 1 | muxing video (hanya audio), frame, IndexedDB |
| `github.com/ffmpegwasm/ffmpeg.wasm` | FFmpeg di WASM | MIT (inti LGPL/GPL) | 29 Sep 2026 | sebagian (COOP/COEP, gagal `file://`) | >25 MB | 1 | semuanya + shim header |
| `github.com/muaz-khan/RecordRTC` | Wrapper `MediaRecorder` legacy | MIT | ~2021 (**abandoned**) | ya | tidak diketahui | 1 | capture WebCodecs deterministik, UI |
| `github.com/jagonzalr/useMediaRecorder` | Hook React tipis | MIT | pra-2025 | tidak (React) | tidak diketahui | 1 | semuanya |
| `github.com/nokarin-dev/FrameExtractor` | App Flutter + ffmpeg native | **GPL-3.0** | Mei 2026 | tidak (bukan JS) | tidak diketahui | 0 | — |

## Aset & codec

Tidak perlu WASM: `VideoEncoder` memakai H.264/VP8/VP9 hardware OS; thumbnail lewat
`OffscreenCanvas.convertToBlob({type:'image/webp'})`. Audio AAC butuh paket WASM LGPL-2.1 —
untuk klip visual, rekam video saja atau Opus di WebM. Demo offline tanpa kamera: `canvas.captureStream(30)`.

## Format sidecar

COCO/CVAT/Web Annotation ditolak (parser + boilerplate). Yang dipakai: JSON berversi di IndexedDB
(`{v, session_id, zone, mime, frames:[{t_ms, frame_key, verdict, conf}]}`), opsional diekspor ke
WebVTT (`<track kind="metadata">`) agar overlay muncul di `<video>` biasa.

## Rakit minimal (klaim model)

`WebCodecs` 1280×720, 24–30 fps, 1,5 Mbps, keyframe tiap 2 dtk; `MediaRecorder` hanya fallback 15 baris;
`mediabunny` + `StreamTarget` chunk 256 KB; tee `VideoFrame` live ke `OffscreenCanvas` (bukan seek
`<video>`); `idb-keyval` untuk chunk + thumbnail + meta. Custom ±140–180 baris. Catatan: `getUserMedia`
dan `VideoEncoder` diblokir di `file://`; harus `localhost`/HTTPS.

## Rekomendasi & alasan menolak

Rekomendasi: vendor `mediabunny.min.mjs` + `idb-keyval/dist/index.js`, ganti `MediaRecorder` + seek loop
dengan `VideoEncoder` ±160 baris. Gugur: `mp4-muxer`/`webm-muxer` (deprecated oleh penulisnya 2025),
`canvas-record` (rekam render loop, bukan track kamera), `mp4box.js` (boilerplate sample table),
`Dexie` (lebih berat untuk pola chunk sekuensial), `webcodecs-utils`/`GitFrame`/`video-frame-extractor`
(app, bukan pustaka), `extendable-media-recorder` (hanya audio), `ffmpeg.wasm` (25 MB + header),
`RecordRTC` (mati 2021), `useMediaRecorder` (React), `FrameExtractor` (GPL + bukan web).

## Tidak terverifikasi (klaim model)

1. Ukuran persis `mediabunny.min.mjs`.
2. Ukuran bundle minified `canvas-record`, `mp4box.js`, `Dexie`, `mp4-muxer`, `webm-muxer`, `extendable-media-recorder`, `RecordRTC`, `ffmpeg.wasm`.
3. Berkas lisensi `reloru/GitFrame` dan `sb2702/webcodecs-utils`.
4. Tanggal commit `dinoosauro/video-frame-extractor` dan `jagonzalr/useMediaRecorder`.
5. Ketersediaan `MediaStreamTrackProcessor` di semua Chrome Android (fallback `requestVideoFrameCallback`).
