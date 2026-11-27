# Sumber — jawaban model B: rekam suara + VAD (Web Audio)

Disalin 2026-11-27 dari jawaban model frontier. **Bukan bukti**; verifikasi di
[`../MEDIA-CAPTURE-REUSE.md`](../MEDIA-CAPTURE-REUSE.md) §2. Klaim keliru ditandai `→`.

Konteks prompt: voice note dapur, offline-first, tanpa bundler, tablet Android, output untuk STT.

## Pencarian yang diklaim

44 query (`vad-web silero javascript github`, `audioworklet recorder pcm 16khz github`,
`opus-recorder javascript github`, `wavesurfer.js github`, `site:github.com topic:voice-activity-detection`,
dst.), 65 halaman dibuka. Catatan model: `file://` memblokir `AudioWorklet.addModule()` dan `Worker`;
`getUserMedia` hanya di `localhost`/HTTPS.

## Tabel kandidat

| Repo | Yang diberi | Lisensi | Terakhir | Statis | Berat | Fit | Yang masih ditulis |
|---|---|---|---|---|---|---|---|
| `ricky0123/vad` (`@ricky0123/vad-web`) | `MicVAD` + `NonRealTimeVAD`, resample 16 kHz, AudioWorklet, callback speech start/end, ONNX Silero | ISC (bobot Silero MIT) | v0.0.31 ~Sep 2026 | ya (`bundle.min.js` + worklet + aset lokal) | ~277 KB JS/WASM + 1,7–2,2 MB ONNX + onnxruntime-web | 4 | encoder WAV RIFF, toggle PTT/hands-free, UI waveform, antrean offline |
| `guptesachin/silvero-vad-js` | Forward pass Silero v5 murni JS + AudioWorklet, tanpa WASM | MIT | diindeks 2026 (commit tak terverifikasi) | ya (ESM + `.bin`/`.json`) | ~1,2 MB bobot | 4 | skrip Python konversi bobot, encoder WAV, UI, state PTT |
| `TEN-framework/ten-vad` | VAD neural latensi rendah, target WASM + JS | Apache-2.0 + syarat tambahan | Nov 2026 | sebagian (build WASM) | ~277 KB WASM | 3 | capture/resample, ring buffer + hangover, encoder, UI |
| `chrisguttandin/extendable-media-recorder` | Ponyfill `MediaRecorder` + encoder WAV via Worker | MIT | ~Sep 2026 | canggung tanpa bundler | 7,2 KB min (encoder WAV) | 3 | seluruh VAD, meter, waveform, metadata |
| `katspaugh/wavesurfer.js` | Waveform canvas, zoom/scrub, plugin `Regions` + `Record` | BSD-3-Clause | v8.1.0 Nov 2026 | ya (ESM/UMD) | ~15,3 KB min+gzip | 4 | bukan VAD; hanya pemutar + region |
| `chris-rudmin/opus-recorder` | Capture AudioWorklet + encoder Opus WASM + resampler | MIT (repo: **no longer maintained**) | `→` push 2025-07-18 (model: Okt 2021, v8.0.5) | ya | tidak diketahui | 1 | VAD, UI; memelihara glue mati |
| `kbumsik/opus-media-recorder` | Polyfill Ogg/WebM Opus + WAV | MIT | v0.8.0 ~2020 | ya (UMD + worker) | tidak diketahui | 1 | resample 16 kHz (terkunci 48 kHz), VAD |
| `otalk/hark` | Ambang dB FFT (`speaking`/`stopped_speaking`) | MIT `→` (tanpa lisensi) | ~2018 | ya | ~3 KB | 1 | semuanya; gagal di noise dapur |
| `meyda/meyda` | Ekstraksi fitur spektral (MFCC, RMS, ZCR) | MIT | ~2024 | ya | tidak diketahui | 1 | VAD/klasifier, recorder, UI |
| `TheCodeTherapy/web-voice-detection` | Wrapper ONNX VAD + `encodeWAV()` | MIT | ~2024 | tidak (esbuild) | tidak diketahui | 1 | bundling, UI |
| `SEPIA-Framework/sepia-web-audio` | AudioWorklet + Speex resampler + WebRTC-VAD WASM | MIT | pra-2025 | ya | tidak diketahui | 2 | WebRTC-VAD salah positif di denting logam; UI |

## Bobot model

- Silero VAD ONNX: ~1,72 MB (v5/v6), ~2,22 MB tergantung opset; ada ekspor 16 kHz ~629 KB. MIT.
- TEN VAD WASM: 277 KB, bobot di dalam WASM. Apache-2.0 + NOTICES.

## Format sidecar

WhisperX/faster-whisper JSON ditolak (terikat mesin STT, tanpa field inspeksi). Pakai `<clip_id>.json`
sederhana (`{start,end}` cocok dengan `Regions` WaveSurfer) + field inspeksi; simpan blob di IndexedDB.

## Rakit minimal (klaim model)

`AudioContext({sampleRate:16000})` (resampler native), `@ricky0123/vad-web` untuk potong senyap,
encoder WAV 16-bit `DataView` 44 byte, `wavesurfer.js` + `Regions` untuk review, IndexedDB untuk antrean.
Custom ±110–140 baris.

## Rekomendasi

`@ricky0123/vad-web` + `wavesurfer.js` + ~125 baris glue. Gugur: `silvero-vad-js` (0 bintang,
pipeline Python), `ten-vad` (binding C/WASM mentah), `extendable-media-recorder` (hanya WAV),
`opus-*` (mati), `hark`/`meyda` (heuristik, salah positif di dapur), `sepia` (WebRTC-VAD).

## Tidak terverifikasi (klaim model)

1. Ukuran persis `vad.bundle.min.js` + worklet v0.0.31 dan versi onnxruntime-web di dalamnya.
2. Commit/issue `guptesachin/silvero-vad-js`.
3. Commit/issue `snakers4/silero-vad` setelah 23 Nov 2026.
4. Ukuran core `extendable-media-recorder`.
5. Jumlah issue `wavesurfer.js`.
6. Eksekusi `AudioWorklet`/`Worker` di `file://` (tidak diuji langsung).
