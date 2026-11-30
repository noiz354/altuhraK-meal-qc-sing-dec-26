# README — adopt/frontend-library-adopt/

Ekstraksi dari clone `adopt/shared-frontend-repos/` (Checkpoint 4, Track A–E) dan
`adopt/shared-frontend-repos/REPOS-FN.md` (Track F–N, Checkpoint 4 lanjutan 2026-11-30).
**Hanya repo berlisensi MIT/Apache/MPL terverifikasi dari file LICENSE di clone (GREEN)**
yang disalin verbatim ke sini. Repo AMBER (tanpa file LICENSE) dan RED (FSL-1.1-ALv2 di G01)
tidak disalin — lihat `REPOS.md` (Track A–E) dan `REPOS-FN.md` (Track F–N) kolom "Keputusan".

Tanggal ekstraksi: 2026-11-30 · Metode: `cp` persis (isi file tidak diubah); LICENSE disalin di root tiap folder asal.

## Track A–E (2026-11-30, sebelumnya)

| Folder di sini | Asal repo (URL) | SHA clone | Lisensi | File yang disalin |
|---|---|---|---|---|
| `02-pasinduumayanga-monorepo-sample/` | https://github.com/PasinduUmayanga/feature-react-vite-monorepo-sample | `c3acd9d` | MIT, © 2026 PasinduUmayanga | `webclient/packages/` (api-client, auth, config, eslint-config, features, hooks, ui, utilities) + `webclient/pnpm-workspace.yaml` + `LICENSE`. Untuk: struktur `frontend/packages/{hooks,api-client,features,ui}/` (Track D). |
| `03-alx-react-bounding-box/` | https://github.com/alx/react-bounding-box | `4cf4db7` | MIT, © 2016-2018 Alexandre Girard | `src/` (components BoundingBox, hooks, types, utils, workers) + `package.json` (manifest dependensi, referensi) + `LICENSE`. Untuk: overlay bbox CV di `medis` (Track B). |
| `04-sumthedev-offline-react-queue/` | https://github.com/sumthedev/offline-react-queue | `943070f` | MIT, © 2026 Sumbal Hashmi | `src/` (core/Queue, RetryManager, SyncEngine; network/NetworkMonitor; react/useOfflineQueue; storage/StorageAdapter, IndexedDBStorage, MemoryStorage), `tests/`, `package.json`, `LICENSE`. Untuk: `useOfflineQueue` → Dexie `outbox` (Track C). |
| `05-abdussamadbello-dexie-sync-kit/` | https://github.com/abdussamadbello/dexie-sync-kit | `4e545d2` | MIT, © 2025 Abdussamad Bello | `src/` (adapters, conflict, core, pull, push, utils; `push/outbox-manager.ts`, `push/change-tracker.ts`, `conflict/strategies.ts`), `test/`, `package.json`, `LICENSE`. Untuk: outbox + leader election + DLQ + strategi konflik (Track C). |
| `07-firxworx-vite-shadcn-workspace/` | https://github.com/firxworx/vite-shadcn-workspace | `b151342` | MIT, © 2024 Kevin Firko | `packages/` (data, react-layout, react-ui, tw-preset-shadcn, tw-preset-workspace, tw-style) + `LICENSE`. Untuk: pola `tw-preset-mealqc` (`@theme` tokens) + AppShell antar 7 app (Track D). |
| `11-dansreis-react-canvas-annotator/` | https://github.com/dansreis/react-canvas-annotator | `febdc08` | MIT, © 2019 WorkAround Online Inc. | `src/` (components/Board + fabric) + `package.json` + `LICENSE`. Untuk: polygon/zoom/drag annotator `medis` tablet (Track B). Perlu FabricJS (MIT). |
| `12-devjanar-react-typescript-2d-bounding-box/` | https://github.com/devjanar/react-typescript-2d-bounding-box | `a448a6f` | MIT, © 2020 Mir Janar Hossain | `frontend/src/components/common/Canvas.tsx` + `InputForm.tsx` + `InterfaceTypes.ts` (disalin ke `components/common/`), `LICENSE`. Untuk: referensi Canvas 2D bbox + mapping koordinat (Track B). Backend Mongo di repo asal TIDAK ikut. |

## Track F–N (2026-11-30, lanjutan)

| Folder di sini | Asal repo (URL) | SHA clone | Lisensi | File yang disalin |
|---|---|---|---|---|
| `F01-react-media-recorder/` | https://github.com/DeltaCircuit/react-media-recorder | `0623e80` | MIT | `src/` (`useReactMediaRecorder` hook) + `index.js` + `package.json` + `LICENSE`. Untuk: `frontend/packages/audio/useAudioRecorder` (Track F) + `packages/video` (G). |
| `F02-react-voice-visualizer/` | https://github.com/YZarytskyi/react-voice-visualizer | `942b9d5` | MIT | `src/` (hooks `useVoiceVisualizer`, components, helpers, types) + `package.json` + `LICENSE`. Untuk: `VoiceWaveform` feedback rekam voice note (Track F). |
| `G02-react-media-tools/` | https://github.com/anthonyrivas/react-media-tools | `d3e933f` | MIT | `src/` (editor, recorder, `browser.ts`, `types.ts`) + `package.json` + `LICENSE`. Untuk: `VideoTrimmer` trim/split (Track G). |
| `G03-screen-recorder-react19/` | https://github.com/yapweijun1996/Screen-Recorder-React-JS-Frontend | `50765fa` | MIT (+ THIRD_PARTY_NOTICES mp4-muxer/webm-muxer) | `src/services/` (`webcodecs/exportHelpers.ts`, `inputValidation.ts`, `videoStorageService.ts`, `mp3ExportService.ts`) + `src/types.ts` + `THIRD_PARTY_NOTICES.md` + `package.json` + `LICENSE`. Untuk: `packages/video/exportService` (Track G) — stack React 19 + Vite 6 exact match. |
| `G04-video-trim/` | https://github.com/TekiDeki/Video-Trim | `d8086bb` | Apache-2.0 | Trim logic vanilla JS + `tests/` (pola 44×44 touch target, sesuai `min-h-12`) + `LICENSE`. Untuk: trim/test pattern (Track G). |
| `H01-react-hls-player/` | https://github.com/gumlet/react-hls-player | `431a492` | MIT | `src/` (`ReactHlsPlayer`, `loadShaka.ts`, `playbackUrl.ts`, `types.ts`) + `package.json` + `LICENSE`. Untuk: `HlsPlayer` tile CCTV (Track H). |
| `I01-offline-ts/` | https://github.com/vilu85/offline-ts | `a7216e3` | MIT | `src/` (`offline.ts`, `checks.ts`, `reconnect.ts`, `types.ts`) + `test/` + `package.json` + `LICENSE`. Untuk: `packages/networking/useConnectivity` (Track I). Zero-dependency. |
| `I02-connectivity-js/` | https://github.com/minseong0324/connectivity-js | `adc32e1` | MIT | `packages/core/` + `packages/react/` (`<Connectivity>`, `useAction` retry/backoff) + `package.json` + `LICENSE`. Untuk: offline banner + wrapper fetch (Track I). |
| `J01-dompurify/` | https://github.com/cure53/DOMPurify | `f8bd12e` | Apache-2.0 / MPL-2.0 dual | `src/` (`purify.ts`, `config.ts`, `types.ts`, `tags.ts`, `attrs.ts`) + `package.json` + `LICENSE` + `LICENSE-MPL` + `SECURITY.md`. Untuk: `packages/sandbox/sanitize.ts` (**wajib ≥ 3.3.2** — CVE-2026-0540, Track J). |
| `J02-isomorphic-dompurify/` | https://github.com/kkomelin/isomorphic-dompurify | `70409ab` | MIT | `src/` (`browser.ts`, `index.ts`) + `package.json` + `LICENSE`. Untuk: isomorphic wrapper (prioritas rendah — 7 SPA client-only cukup DOMPurify langsung, Track J). |

## Repo AMBER/RED — pola saja, tidak disalin ke sini

| # | Repo | Kenapa | Pola yang dipakai nanti (port dari clone lokal) |
|---|---|---|---|
| 01 | krischimk/prio | Tidak ada file LICENSE | `src/sync/` (syncEngine + remoteGateway interface) + `src/db/` pola Dexie 4 per-user → `frontend/shared/packages/sync/` (tulis ulang minimal, adaptasi ke REST Meal QC) |
| 06 | trungung/shadcn-vite-react-typescript-monorepo | Tidak ada file LICENSE | pola `packages/ui/` shadcn + `components.json` aliases + shared eslint/ts configs |
| 08 | XxRAYDExX/Kitchen-Display-System | Tidak ada file LICENSE | pola KDS React 19 dual-interface (dashboard + phone) → `dapur`, `sopir`/`sekolah` |
| 09 | DhanushBattu/Hotel-management | Tidak ada file LICENSE | pola KDS ticket card + station-split + PIN login → `dapur` |
| 13 | ShubhamSahaniNitkkr/offline-first-task-management-app | Tidak ada file LICENSE | pola `packages/shared/` Zod validators + `apps/web/src/offline/` sync engine |
| 14 | vamsi-krishna2580/offlinesync | Tidak ada file LICENSE | pola `packages/offlinesync-types/` + `DexieStorageAdapter` + view Operation Queue/Conflict Center → `admin` audit |
| 15 | ghilaslinz/Playwirght-accessibility-script | Tidak ada file LICENSE | pola rule-mapping dict axe→WCAG → `frontend/shared/packages/test-utils/` (a11y fixture) + Playwright route-loop |
| F03 | wmik/use-media-recorder | Tidak ada file LICENSE di root (ada `license` kecil, bukan lisensi resmi) | pola hook pause/mute/liveStream — jangan salin verbatim |
| F04 | zer0dt/react-audio-recorder | Tidak ada file LICENSE | pola `AudioRecorder` component + `useAudioRecorder` hook + download WAV/mp3 |
| F05 | luan11/voice-recorder | Tidak ada file LICENSE | pola full voice-note app reference (MediaRecorder + Tailwind) |
| G01 | kentcdodds/kody-video | **FSL-1.1-ALv2 (RED)** — otomatis jadi proprietary setelah 2 tahun | pola architecture hold-to-record + filmstrip thumbnails + IndexedDB — jangan salin verbatim |

Repo #10 `alfi-j/chefcito` (Track A–E) dan repo H02 `yemson/react-ts-hls-player` (Track F–N) tidak ter-clone (GitHub 404, repo sudah tidak ada) — lihat `REPOS.md` / `REPOS-FN.md`.

## Catatan integrasi

- Folder ini bukan package npm yang di-publish; file-file di sini disalin verbatim (LICENSE disertakan) sebagai vendor referensi.
- Pemindahan ke `frontend/shared/packages/{ui,sync,hooks,types,test-utils}/` adalah Checkpoint 5 (satu fitur, satu bukti pytest) — lihat `docs/work/2026-11-30-rencana-clone-adopt-frontend.md` §4 dan prompt §1 Checkpoint 5–6.
- Dependensi yang dibutuhkan file-file ini (React 18/19, Dexie 4, Tailwind 4, FabricJS, pnpm/Turborepo, tsup) dipasang di app yang memakainya, bukan di folder adopt.
