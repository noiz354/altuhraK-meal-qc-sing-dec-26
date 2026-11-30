# REPOS-FN.md — Clone referensi Track F–N (Meal QC)

Tanggal clone: 2026-11-30 · Metode: `setup-FN.sh` (`git clone --depth 1`, tanpa build/install) ·
Ukuran total: `85M` (14 clone sukses, 1 gagal — lihat baris H02) · `node_modules`: 0 di semua clone.
Urutan kerja: **clone dulu semua repo** (tanpa menunggu lisensi) → lisensi dibaca dari file `LICENSE` di clone → bawa yang dibutuhkan ke shared libraries (`adopt/frontend-library-adopt/`).

Klasifikasi: **GREEN** = file LICENSE berlisensi bebas (MIT/Apache-2.0/MPL-2.0/dsb.) di root clone → boleh disalin verbatim ke shared libraries.
**AMBER** = tidak ada file LICENSE/COPYING di root clone → clone untuk referensi/pola, DILARANG salin verbatim.
**RED** = lisensi non-komersial/NC/SA atau convert-to-proprietary di file LICENSE (FSL-1.1-ALv2 = MIT saat ini, **otomatis jadi proprietary setelah 2 tahun** → tidak disalin verbatim).
Catatan: lisensi dibaca dari isi file LICENSE di clone (bukan halaman GitHub, bukan laporan scout).

| # | Repo (URL) | SHA pendek (HEAD) | Lisensi DARI file LICENSE di clone | Kelas | Keputusan | File yang dibutuhkan |
|---|---|---|---|---|---|---|
| F01 | https://github.com/DeltaCircuit/react-media-recorder | `0623e80` | MIT (Copyright di file LICENSE) | GREEN | salin verbatim | `src/` (hook `useReactMediaRecorder`) + `index.js` + `package.json` |
| F02 | https://github.com/YZarytskyi/react-voice-visualizer | `942b9d5` | MIT | GREEN | salin verbatim | `src/` (hooks `useVoiceVisualizer`, `components/VoiceVisualizer`, `helpers`, `types`) |
| F03 | https://github.com/wmik/use-media-recorder | `bf5bb13` | (tidak ada file LICENSE di root; ada file `license` kecil — isi bukan lisensi resmi) | AMBER | pola saja | pola `index.js` hook — jangan salin verbatim |
| F04 | https://github.com/zer0dt/react-audio-recorder | `1c5298c` | (tidak ada file LICENSE) | AMBER | pola saja | pola `AudioRecorder` component + hook |
| F05 | https://github.com/luan11/voice-recorder | `ba6539a` | (tidak ada file LICENSE) | AMBER | pola saja | pola full voice-note app reference |
| G01 | https://github.com/kentcdodds/kody-video | `b4c7845` | Functional Source License (FSL-1.1-ALv2) — **bukan MIT/Apache efek saat ini; otomatis proprietary setelah 2 tahun** | RED | jangan salin verbatim (pola saja) | `lib/recorder.ts`, `lib/thumbs.ts`, `lib/storage.ts` — pola saja |
| G02 | https://github.com/anthonyrivas/react-media-tools | `d3e933f` | MIT | GREEN | salin verbatim | `src/` (editor, recorder, `browser.ts`, `types.ts`) + `package.json` |
| G03 | https://github.com/yapweijun1996/Screen-Recorder-React-JS-Frontend | `50765fa` | MIT (+ `THIRD_PARTY_NOTICES.md` untuk mp4-muxer/webm-muxer) | GREEN | salin verbatim | `src/services/` (`webcodecs/exportHelpers.ts`, `webcodecs/inputValidation.ts`, `videoStorageService.ts`, `mp3ExportService.ts`, `webcodecs/` pipeline) + `types.ts` |
| G04 | https://github.com/TekiDeki/Video-Trim | `d8086bb` | Apache-2.0 | GREEN | salin verbatim | Trim logic (vanilla JS) + `tests/` pola 44×44 touch target |
| H01 | https://github.com/gumlet/react-hls-player | `431a492` | MIT | GREEN | salin verbatim | `src/` (`ReactHlsPlayer` component, `loadShaka.ts`, `playbackUrl.ts`, `types.ts`) + `package.json` |
| H02 | https://github.com/yemson/react-ts-hls-player | — | — (GitHub 404: `remote: Repository not found.`, API 404) | SKIP | tidak di-clone (repo tidak ada) | TypeScript HLS player — TIDAK DAPAT diambil; alternatif dari H01 |
| I01 | https://github.com/vilu85/offline-ts | `a7216e3` | MIT | GREEN | salin verbatim | `src/` (`offline.ts`, `checks.ts`, `reconnect.ts`, `types.ts`) + `test/` |
| I02 | https://github.com/minseong0324/connectivity-js | `adc32e1` | MIT | GREEN | salin verbatim | `packages/core/`, `packages/react/` (`<Connectivity>`, `useAction`) |
| J01 | https://github.com/cure53/DOMPurify | `f8bd12e` | Apache-2.0 / MPL-2.0 dual (`LICENSE` Apache-2.0 + `LICENSE-MPL`); **wajib pakai ≥ 3.3.2** (CVE-2026-0540 diperbaiki 3.3.2) | GREEN | salin verbatim (library) | `src/` (`purify.ts`, `config.ts`, `types.ts`, `tags.ts`, `attrs.ts`) + `package.json` (pin `dompurify@^3.3.2`) |
| J02 | https://github.com/kkomelin/isomorphic-dompurify | `70409ab` | MIT | GREEN | salin verbatim | `src/` (`browser.ts`, `index.ts` isomorphic wrapper) — prioritas rendah (client-only SPA cukup DOMPurify langsung) |

## Ringkasan

- 14 dari 15 repo ter-clone (85 MB). Repo H02 `yemson/react-ts-hls-player` 404 di GitHub (tidak ada lagi) — SKIP.
- GREEN: 10 repo (F01, F02, G02, G03, G04, H01, I01, I02, J01, J02) — file lisensi MIT/Apache terverifikasi dari clone. Yang boleh disalin verbatim ke `adopt/frontend-library-adopt/`.
- AMBER: 3 repo (F03, F04, F05) — tanpa file LICENSE di root (F03 punya file `license` kecil yang tidak terbaca sebagai lisensi resmi). Hanya pola.
- RED: 1 repo (G01 `kody-video` — FSL-1.1-ALv2, otomatis jadi proprietary setelah 2 tahun; **jangan salin verbatim**). Pola saja.
- Koreksi atas laporan scout Track F–N: laporan §4 mengasumsikan hampir semua AMBER "perlu cek" — verifikasi nyata dari clone menunjukkan justru 10 GREEN. Klasifikasi di atas yang menang (dari file LICENSE di clone, bukan dari laporan).
- Langkah berikutnya (Checkpoint 5–6): ekstraksi GREEN ke `adopt/frontend-library-adopt/` (kolom terakhir), integrasi satu fitur + update dokumen kanonik AGENTS.md §7.
