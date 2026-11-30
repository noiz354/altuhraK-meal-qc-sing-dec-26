# REPOS.md — Clone referensi shared frontend library (Meal QC)

Tanggal clone: 2026-11-30 · Metode: `setup.sh` (`git clone --depth 1`, tanpa build/install) ·
Ukuran total: `51M` (14 clone sukses, 1 gagal — lihat baris 10) · `node_modules`: 0 di semua clone.
Urutan kerja: **clone dulu semua repo** (tanpa menunggu lisensi) → lisensi dibaca dari file `LICENSE` di clone → bawa yang dibutuhkan ke shared libraries (`adopt/frontend-library-adopt/`).

Klasifikasi: **GREEN** = file LICENSE berlisensi bebas (MIT/Apache/BSD/ISC/dsb.) di root clone → boleh disalin verbatim ke shared libraries.
**AMBER** = tidak ada file LICENSE/COPYING di root clone → clone untuk referensi/pola, DILARANG salin verbatim.
**RED** = lisensi non-komersial/NC/SA di file LICENSE (tidak ada yang terdeteksi kali ini).
Catatan: lisensi dibaca dari isi file LICENSE di clone (bukan halaman GitHub, bukan laporan scout).

| # | Repo (URL) | SHA pendek (HEAD) | Lisensi DARI file LICENSE di clone | Kelas | Keputusan | File yang dibutuhkan (§2 rencana) |
|---|---|---|---|---|---|---|
| 01 | https://github.com/krischimk/prio | `e89e362` | (tidak ada file LICENSE) | AMBER | pola saja | `src/sync/syncEngine.ts`, `src/sync/remoteGateway.ts`, `src/db/` — pakai sebagai pola, tulis ulang minimal di `frontend/shared/packages/sync/` |
| 02 | https://github.com/PasinduUmayanga/feature-react-vite-monorepo-sample | `c3acd9d` | MIT (2026 PasinduUmayanga) | GREEN | salin verbatim | `packages/hooks/`, `packages/api-client/`, `packages/features/`, `pnpm-workspace.yaml` |
| 03 | https://github.com/alx/react-bounding-box | `4cf4db7` | MIT (2016-2018 Alexandre Girard) | GREEN | salin verbatim | `<Boundingbox>` component + TS defs |
| 04 | https://github.com/sumthedev/offline-react-queue | `943070f` | MIT (2026 Sumbal Hashmi) | GREEN | salin verbatim | `useOfflineQueue` hook + StorageAdapter interface + in-memory test adapter |
| 05 | https://github.com/abdussamadbello/dexie-sync-kit | `4e545d2` | MIT (2025 Abdussamad Bello) | GREEN | salin verbatim | outbox + strategy registry + leader election + DLQ |
| 06 | https://github.com/trungung/shadcn-vite-react-typescript-monorepo | `e8dc73a` | (tidak ada file LICENSE) | AMBER | pola saja | `packages/ui/` pola shadcn + `components.json` aliases; shared eslint/ts configs |
| 07 | https://github.com/firxworx/vite-shadcn-workspace | `b151342` | MIT (2024 Kevin Firko) | GREEN | salin verbatim | `packages/tw-preset-workspace/` (→ `tw-preset-mealqc`); `packages/react-ui/` tsup config; `packages/react-layout/` |
| 08 | https://github.com/XxRAYDExX/Kitchen-Display-System | `7dbae88` | (tidak ada file LICENSE) | AMBER | pola saja | kitchen dashboard component; phone interface component |
| 09 | https://github.com/DhanushBattu/Hotel-management | `7b92617` | (tidak ada file LICENSE) | AMBER | pola saja | KDS ticket card; station-split layout; PIN login; `components/` Button/Card/Modal |
| 10 | https://github.com/alfi-j/chefcito | — | — (GitHub 404: `remote: Repository not found.`, API 404) | SKIP | tidak di-clone (repo tidak ada) | `src/app/(app)/kds/` + i18n — TIDAK DAPAT diambil; alternatif dari tabel §2 tetap berlaku via #08/#09 |
| 11 | https://github.com/dansreis/react-canvas-annotator | `febdc08` | MIT (2019 WorkAround Online Inc.) | GREEN | salin verbatim | polygon overlay; zoom/drag viewport |
| 12 | https://github.com/devjanar/react-typescript-2d-bounding-box | `a448a6f` | MIT (2020 Mir Janar Hossain) | GREEN | salin verbatim | `frontend/src/components/common/Canvas.tsx` |
| 13 | https://github.com/ShubhamSahaniNitkkr/offline-first-task-management-app | `6b51691` | (tidak ada file LICENSE) | AMBER | pola saja | `packages/shared/` Zod validators; `apps/web/src/offline/` sync engine |
| 14 | https://github.com/vamsi-krishna2580/offlinesync | `3440e1f` | (tidak ada file LICENSE) | AMBER | pola saja | `packages/offlinesync-types/` kontrak TS; `DexieStorageAdapter`; Operation Queue/Conflict Center view |
| 15 | https://github.com/ghilaslinz/Playwirght-accessibility-script | `528495a` | (tidak ada file LICENSE) | AMBER | pola saja | rule-mapping dictionary JSON/TS; report templates |

## Ringkasan

- 14 dari 15 repo ter-clone (51 MB). Repo #10 `alfi-j/chefcito` 404 di GitHub (tidak ada lagi) — dicatat sebagai SKIP, bukan kegagalan clone.
- GREEN: 7 repo (02, 03, 04, 05, 07, 11, 12) — file lisensi MIT terverifikasi dari clone. Ini yang boleh disalin verbatim ke `adopt/frontend-library-adopt/`.
- AMBER: 7 repo (01, 06, 08, 09, 13, 14, 15) — tanpa file LICENSE. Hanya pola; reimplementasi minimal di `frontend/shared/packages/` nanti, bukan menyalin kode.
- RED: 0.
- Langkah berikutnya (Checkpoint 4 prompt): ekstraksi file GREEN ke `adopt/frontend-library-adopt/` (tabel kolom terakhir), lalu integrasi satu fitur + update dokumen kanonik AGENTS.md §7.
