# RESEARCH — Rekam klip & suara di browser (WebCodecs / Web Audio)

Tanggal: 2026-11-27 · Sumber: dua jawaban model frontier, teks asli di
[`source/media-capture-model-a.md`](source/media-capture-model-a.md) (video) dan
[`source/media-capture-model-b.md`](source/media-capture-model-b.md) (audio/VAD).
Metadata di §2 diambil dari `api.github.com` dan `api.npmjs.org`, bukan dari ingatan model.

Konteks: prototipe statis tanpa bundler; F03 (voice note → log) masih `SPEC_ONLY`; F11 live monitor
Lab dan menurut ADR-0005 memakai snapshot T1, bukan WebRTC. **Tidak ada fitur rekam di jalur demo
utama saat ini.**

## 0. Temuan

1. **Untuk F03, masalah nyatanya bukan VAD — container.** `MediaRecorder` di Chrome menghasilkan
   `audio/webm;codecs=opus`, sedangkan F03 hanya menerima `ogg/wav/m4a`. Jalur termurah: rekam PCM
   16 kHz lalu tulis header WAV sendiri (~35 baris), bukan menambah pustaka.
2. **Ukuran aman:** WAV 16 kHz mono 16-bit untuk 120 dtk = 16.000 × 2 × 120 = **3.840.000 B
   (3,8 MB)**, di bawah batas F03 8 MB.
3. **VAD lokal bertabrakan dengan P1.** Silero/TEN VAD adalah model yang dieksekusi di perangkat;
   `00-CONSTITUTION` P1 melarang model lokal. Transkripsi F03 tetap lewat Vultr; VAD hanya
   penghemat bandwidth, bukan kebutuhan demo.
4. **Video inspeksi tidak punya tempat di hero flow.** WebCodecs + mediabunny baru relevan bila
   klip insiden diminta; saat ini tidak ada endpoint maupun layar yang memakainya.

## 1. Metode

Dua prompt build-vs-reuse (video 10–30 dtk; voice note VAD) dengan syarat: offline, tanpa bundler,
tablet Android menengah, lisensi permisif, tidak ada proyek mati sebelum 2025. Model diminta
menyertakan URL per klaim dan daftar "tidak terverifikasi". Verifikasi ulang di §2.

## 2. Metadata terverifikasi

| Repo | Lisensi (GitHub / npm) | Push terakhir | Bintang | npm | Berat |
|---|---|---|---|---|---|
| `Vanilagy/mediabunny` | MPL-2.0 / MPL-2.0 | 2026-11-26 | 7.564 | 7.727.327/mgg, v1.66.5 | 11,9 MB unpacked (tree-shake) |
| `jakearchibald/idb-keyval` | NOASSERTION / **Apache-2.0** | 2026-07-08 | 3.260 | 15.933.454/mgg, v6.3.0 | 55 KB unpacked |
| `dexie/Dexie.js` | Apache-2.0 | 2026-11-16 | 14.692 | 3.581.227/mgg, v4.4.7 | 3,2 MB unpacked |
| `gpac/mp4box.js` | BSD-3-Clause | 2026-11-24 | 2.487 | — | — |
| `dmnsgn/canvas-record` | MIT | 2026-11-13 | 437 | — | — |
| `Vanilagy/mp4-muxer` | MIT | 2025-09-21 | 618 | 539.453/mgg, v5.2.2 | 156 KB unpacked |
| `ffmpegwasm/ffmpeg.wasm` | MIT (inti LGPL/GPL) | 2026-09-29 | 17.996 | — | >25 MB WASM |
| `ricky0123/vad` | NOASSERTION / **ISC** | 2026-09-12 | 2.083 | 610.322/mgg, v0.0.31 | 6,8 MB unpacked + ONNX |
| `snakers4/silero-vad` | MIT | 2026-11-26 | 10.779 | — | ONNX ~1,7–2,2 MB |
| `TEN-framework/ten-vad` | NOASSERTION (Apache-2.0 + NOTICES) | 2026-11-27 | 2.320 | — | WASM 277 KB |
| `katspaugh/wavesurfer.js` | BSD-3-Clause | 2026-11-24 | 10.483 | 2.029.533/mgg, v8.1.1 | — |
| `chris-rudmin/opus-recorder` | NOASSERTION | 2025-07-18 | 996 | — | README: no longer maintained |
| `otalk/hark` | **tanpa lisensi** | 2020-11-13 | 571 | — | ~3 KB |

Catatan: `idb-keyval` dan `vad-web` hanya NOASSERTION di GitHub (deteksi lisensi gagal); npm
menyebut Apache-2.0 dan ISC. `hark` tidak boleh dipakai (tanpa lisensi).

## 3. Yang relevan untuk proyek ini

| Kebutuhan | Jalur | Alasan |
|---|---|---|
| F03 voice note (bila dibangun) | `AudioContext({sampleRate:16000})` + encoder WAV `DataView` ~35 baris | F03 menerima `wav`; `MediaRecorder` Chrome mengirim `webm/opus` yang tidak diterima |
| Antrean offline F03 | `idb-keyval` (Apache-2.0, 55 KB) atau IndexedDB langsung | `design-system` sudah menetapkan IndexedDB, bukan `localStorage` |
| Pemutaran ulang + region | `wavesurfer.js` (BSD-3, 2 jt unduhan/mgg) | hanya bila layar review dibangun; bukan untuk demo sekarang |
| Klip video insiden | `mediabunny` (MPL-2.0) + WebCodecs | tidak ada endpoint/layar; tunda |
| VAD lokal | Silero / TEN | **bertabrakan P1**; jangan dipakai tanpa keputusan pemilik |
| Transkode apa pun | `ffmpeg.wasm` | 25 MB + header COOP/COEP; ditolak |

## 4. Keputusan

- **Tidak ada kode yang diubah.** Tidak ada fitur rekam di jalur demo; menambah pipeline sekarang
  berarti kode tanpa layar.
- Bila F03 dibangun: WAV 16 kHz mono dari `AudioContext` + sidecar JSON; tanpa pustaka VAD, tanpa
  muxer; unggah ke endpoint F03 yang sudah menerima `wav`.
- Bila klip video diminta: `mediabunny` + `StreamTarget`; `mp4-muxer`/`webm-muxer` tidak dipakai
  (penulisnya menyatakan deprecated), `ffmpeg.wasm` ditolak.
- `wavesurfer.js` hanya untuk layar review, bukan perekam.

## 5. Open question

- `Q-MED-1` — Apakah VAD lokal dianggap "model lokal" yang dilarang P1? Dampak: menentukan apakah
  potong-senyap di perangkat boleh. Pemutus: pemilik produk.
- `Q-MED-2` — Apakah F03 memerlukan `ogg` (bukan `wav`) karena batas 8 MB? WAV 120 dtk = 3,8 MB,
  jadi `wav` cukup; perlu konfirmasi saat endpoint dibangun.
- `Q-MED-3` — Klip video insiden belum punya pemilik fitur; F11 masih di Labs dan memakai snapshot.

## 6. Next step

- [ ] Bila F03 masuk sprint: tulis AC format `wav` + tes 120 dtk/8 MB sebelum kode perekam.
- [ ] Putuskan `Q-MED-1` sebelum memakai VAD apa pun.
