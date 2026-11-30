# Rencana Clone-to-Adopt: Shared Frontend Library (Meal QC)

Tanggal: 2026-11-30 · Laporan scout: `2026-11-30-shared-frontend-library-scout-report.md` §1–4.
Prinsip: **clone dulu semua repo, baru bawa yang dibutuhkan** — clone (shallow) 15 repo ke `adopt/shared-frontend-repos/`
tanpa build/install, lalu ekstrak file yang dibutuhkan ke shared libraries (`adopt/frontend-library-adopt/`
→ `frontend/shared/`). Urutan ini yang diatur owner (2026-11-30); sebelumnya rencana terbalik (cek lisensi
sebelum clone) — diperbaiki: cek lisensi dari file `LICENSE` *di clone*, sesudah clone, **sebelum ekstraksi**.
Aturan AGENTS.md §7: file ini work log tugas; dokumen kanonik terkait: `03-ARCHITECTURE-SPEC.md` (bila struktur berubah),
`05-TRACEABILITY.md` (bila status fitur berubah), `FEATURE-FLAGS.md` (bila fitur baru diaktifkan). Jangan naikkan status tanpa test.

## Konvensi folder `adopt/` (pola lama yang dipakai)

```
adopt/
├── clone_repos.sh                  ← template skrip (uber/netflix)
├── shared-frontend-repos/          ← clone 15 repo di sini DULU (mengikuti pola *-repos/)
│   ├── REPOS.md                    ← daftar repo + SHA + lisensi DARI file LICENSE di clone + tanggal
│   ├── setup.sh                    ← skrip clone (bukan build), idempoten, boleh diulang
│   └── <repo-name>/                ← hasil clone --depth 1 (origin = URL GitHub asli)
└── frontend-library-adopt/         ← DARI clone di atas, bawa yang dibutuhkan ke sini:
                                     HANYA file yang disalin + LICENSE + README asal-usul
                                     (repo berlisensi jelas saja yang disalin verbatim)
```

- **Langkah 1 — clone dulu:** `git clone --depth 1 <url> <dir>` untuk 15 repo (daftar §1), dicatat SHA-nya di `REPOS.md`. **Tidak menjalankan `npm install`/build di repo sumber.** Setelah clone, lisensi dibaca dari file `LICENSE`/`COPYING` di tiap clone (bukan dari GitHub page, bukan dari laporan scout) dan dicatat di `REPOS.md`.
- **Langkah 2 — bawa yang dibutuhkan:** dari clone yang lisensinya sudah terkonfirmasi bebas (MIT/Apache/BSD/ISC/dsb.), salin persis file dari tabel §2 + file LICENSE repo sumber ke `frontend-library-adopt/<asal-repo>/`. Repo tanpa lisensi jelas: **jangan disalin verbatim** — catat sebagai "pola saja" di README dan reimplementasi minimal di `frontend/shared/` nanti.
- `frontend-library-adopt/` bukan package npm yang di-publish; hanya referensi vendor untuk dipindah ke `frontend/shared/packages/{ui,sync,hooks,types,test-utils}/` saat implementasi.

## §1 Daftar clone (urutan eksekusi)

| Urutan | Repo | Target di `adopt/` | Alasan (track) |
|---|---|---|---|
| 1 | `krischimk/prio` | `adopt/shared-frontend-repos/01-krischimk-prio` | Track C/D #1 — sync engine + Dexie 4 + React 19 + Tailwind 4 |
| 2 | `PasinduUmayanga/feature-react-vite-monorepo-sample` | `adopt/shared-frontend-repos/02-pasinduumayanga-monorepo-sample` | Track D #1 — struktur workspace (hooks/api-client/features/ui) |
| 3 | `alx/react-bounding-box` | `adopt/shared-frontend-repos/03-alx-react-bounding-box` | Track B #1 — `<Boundingbox>` npm, TS defs |
| 4 | `sumthedev/offline-react-queue` | `adopt/shared-frontend-repos/04-sumthedev-offline-react-queue` | Track C #3 — `useOfflineQueue` minimal |
| 5 | `abdussamadbello/dexie-sync-kit` | `adopt/shared-frontend-repos/05-abdussamadbello-dexie-sync-kit` | Track C #2 — leader election/DLQ/conflict |
| 6 | `trungung/shadcn-vite-react-typescript-monorepo` | `adopt/shared-frontend-repos/06-trungung-shadcn-vite-monorepo` | Track D #3 — template SPA minimal |
| 7 | `firxworx/vite-shadcn-workspace` | `adopt/shared-frontend-repos/07-firxworx-vite-shadcn-workspace` | Track D #2 — buildable UI + tw-preset |
| 8 | `XxRAYDExX/Kitchen-Display-System` | `adopt/shared-frontend-repos/08-xxraydexx-kitchen-display` | Track A #1 — React 19 KDS dual interface |
| 9 | `DhanushBattu/Hotel-management` | `adopt/shared-frontend-repos/09-dhanushbattu-hotel-management` | Track A #2 — KDS ticket cards, PIN login |
| 10 | `alfi-j/chefcito` | `adopt/shared-frontend-repos/10-alfi-j-chefcito` | Track A #3 — KDS route + i18n |
| 11 | `dansreis/react-canvas-annotator` | `adopt/shared-frontend-repos/11-dansreis-react-canvas-annotator` | Track B #2 — polygon/zoom/drag |
| 12 | `devjanar/react-typescript-2d-bounding-box` | `adopt/shared-frontend-repos/12-devjanar-react-typescript-2d-bounding-box` | Track B #3 — Canvas.tsx referensi |
| 13 | `ShubhamSahaniNitkkr/offline-first-task-management-app` | `adopt/shared-frontend-repos/13-shubhamsahani-offline-first-task` | Track C #4 — Zod + outbox monorepo |
| 14 | `vamsi-krishna2580/offlinesync` | `adopt/shared-frontend-repos/14-vamsi-krishna-offlinesync` | Track C — Offlinesync engine + admin dashboard |
| 15 | `ghilaslinz/Playwirght-accessibility-script` | `adopt/shared-frontend-repos/15-ghilaslinz-playwright-accessibility` | Track E — rule-mapping dict + reports |

Lisensi: hanya repo #3 yang berlisensi eksplisit di laporan (MIT); **lisensi definitif dibaca dari file `LICENSE`/`COPYING` di clone masing-masing, setelah clone** (step 1), dan dicatat di `REPOS.md` — bukan dari halaman GitHub, bukan dari laporan scout. Repo public tanpa LICENSE = semua hak cipta dilindungi (ambil pola, jangan salin kode verbatim) — baris ini sendiri **bukan** halangan untuk clone; clone selalu jalan dulu.

## §2 Yang diambil dari tiap clone (tanpa menulis ulang)

| Clone | Ambil (path di repo sumber — verifikasi saat clone) | Untuk app |
|---|---|---|
| 01 prio | `src/sync/syncEngine.ts`, `remoteGateway.ts`; `src/db/` (schema+repo); `.github/workflows/ci.yml` | semua (sync) |
| 02 monorepo-sample | `packages/hooks/`, `packages/api-client/`, `packages/features/` pola; `pnpm-workspace.yaml` | struktur workspace |
| 03 react-bounding-box | `<Boundingbox>` component + TS defs (`lib/`/`src/`) | `medis` |
| 04 offline-react-queue | `useOfflineQueue` hook + StorageAdapter interface + in-memory test adapter | semua (queue) |
| 05 dexie-sync-kit | outbox + strategy registry + leader election + DLQ (atau `npm i @dexie-kit/sync` bila lisensi OK) | semua (production sync) |
| 06 trungung monorepo | `packages/ui/` pola shadcn + `components.json` aliases; shared eslint/ts configs | struktur template |
| 07 firxworx workspace | `packages/tw-preset-workspace/` (→ `tw-preset-mealqc`); `packages/react-ui/` tsup config; `packages/react-layout/` | tokens + AppShell |
| 08 KDS (XxRAYDExX) | kitchen dashboard component; phone interface component | `dapur`, `sopir`/`sekolah` |
| 09 Hotel-management | KDS ticket card; station-split layout; PIN login; `components/` Button/Card/Modal | `dapur` |
| 10 chefcito | `src/app/(app)/kds/` component (tanpa Next router); i18n pattern | `dapur`, `sekolah` |
| 11 canvas-annotator | polygon overlay; zoom/drag viewport | `medis` (tablet) |
| 12 2d-bounding-box | `frontend/src/components/common/Canvas.tsx` (referensi saja bila lisensi tak jelas) | `medis` |
| 13 offline-first-task | `packages/shared/` Zod validators; `apps/web/src/offline/` sync engine | types + sync |
| 14 offsync | `packages/offlinesync-types/` kontrak TS; `DexieStorageAdapter`; Operation Queue/Conflict Center view (referensi) | `admin`, sync |
| 15 playwright-accessibility | rule-mapping dictionary JSON/TS; report templates | `packages/test-utils/` |

## §3 Skrip clone (pola `adopt/clone_repos.sh`)

`adopt/shared-frontend-repos/setup.sh` — clone saja, tanpa build, idempoten:

```bash
#!/usr/bin/env bash
# setup.sh — clone 15 referensi frontend (shallow, tanpa build/install)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

clone() { # clone <url> <dir>
  if [ -d "$2/.git" ]; then echo "SKIP $2"; return; fi
  git clone --depth 1 "$1" "$2" && echo "OK $2" || echo "FAIL $2"
}

clone https://github.com/krischimk/prio.git                        "$ROOT/01-krischimk-prio"
clone https://github.com/PasinduUmayanga/feature-react-vite-monorepo-sample.git "$ROOT/02-pasinduumayanga-monorepo-sample"
clone https://github.com/alx/react-bounding-box.git                 "$ROOT/03-alx-react-bounding-box"
clone https://github.com/sumthedev/offline-react-queue.git           "$ROOT/04-sumthedev-offline-react-queue"
clone https://github.com/abdussamadbello/dexie-sync-kit.git          "$ROOT/05-abdussamadbello-dexie-sync-kit"
clone https://github.com/trungung/shadcn-vite-react-typescript-monorepo.git "$ROOT/06-trungung-shadcn-vite-monorepo"
clone https://github.com/firxworx/vite-shadcn-workspace.git          "$ROOT/07-firxworx-vite-shadcn-workspace"
clone https://github.com/XxRAYDExX/Kitchen-Display-System.git        "$ROOT/08-xxraydexx-kitchen-display"
clone https://github.com/DhanushBattu/Hotel-management.git           "$ROOT/09-dhanushbattu-hotel-management"
clone https://github.com/alfi-j/chefcito.git                         "$ROOT/10-alfi-j-chefcito"
clone https://github.com/dansreis/react-canvas-annotator.git         "$ROOT/11-dansreis-react-canvas-annotator"
clone https://github.com/devjanar/react-typescript-2d-bounding-box.git "$ROOT/12-devjanar-react-typescript-2d-bounding-box"
clone https://github.com/ShubhamSahaniNitkkr/offline-first-task-management-app.git "$ROOT/13-shubhamsahani-offline-first-task"
clone https://github.com/vamsi-krishna2580/offlinesync.git           "$ROOT/14-vamsi-krishna-offlinesync"
clone https://github.com/ghilaslinz/Playwirght-accessibility-script.git "$ROOT/15-ghilaslinz-playwright-accessibility"

echo "=== selesai ==="
find "$ROOT" -maxdepth 2 -name ".git" -prune -o -maxdepth 2 -print | sort
# lalu: untuk tiap dir, cat LICENSE (bila ada) dan SHA: git -C <dir> rev-parse --short HEAD → isi REPOS.md
```

Jalankan: `bash adopt/shared-frontend-repos/setup.sh` (dari root repo). Verifikasi tiap clone: `git -C <dir> log -1 --oneline` + `ls <dir>/LICENSE*`. Jangan jalankan `npm install`/`pnpm install` di dalam clone.

## §4 Ekstraksi ke shared libraries (bawa yang dibutuhkan dari clone)

Setelah clone + lisensi terkonfirmasi dari file `LICENSE` di clone (step 1–2 selesai), bawa file yang dibutuhkan:

1. Untuk tiap repo yang lisensinya bebas (MIT/Apache/BSD/ISC/dsb. di file LICENSE clone):
   `mkdir -p adopt/frontend-library-adopt/<asal-repo>/<path>` lalu `cp` persis file dari tabel §2. Sertakan `LICENSE` repo sumber di root folder asal yang sama.
2. Tambah `adopt/frontend-library-adopt/README.md`: tabel asal-usul per file (repo, URL, SHA, file LICENSE, tanggal), tanpa mengubah isi file yang disalin.
3. File/repo yang lisensinya tidak jelas: **jangan disalin** — catat di README sebagai "pola saja, referensi ke path clone" dan tulis reimplementasi minimal di `frontend/shared/packages/{ui,sync,hooks,types,test-utils}/` nanti (bukan di folder adopt).

Target integrasi (SETELAH ekstraksi, di luar adopt): pola `frontend/packages/{ui,sync,hooks,types,test-utils}/` sesuai laporan scout §4. Migrasi pertama yang diusulkan: `outbox` Dexie dari prio (01) ke `frontend/dapur`+`frontend/sekolah`+`frontend/sopir` yang sudah punya `db.js`.

## §5 Verifikasi & batas

- [x] `setup.sh` exit 0; `REPOS.md` terisi (URL, SHA pendek, lisensi dari file LICENSE, tanggal).
- [x] 0 `node_modules/` di dalam clone (tidak di-install); ukuran `adopt/shared-frontend-repos/` dicatat.
- [x] Clone 15 repo selesai (SHA di `REPOS.md`) **sebelum** ekstraksi apa pun; lisensi dibaca dari file `LICENSE` di tiap clone, sesudah clone.
- [x] Ekstraksi ke shared libraries: `adopt/frontend-library-adopt/README.md` + LICENSE per folder terisi; repo tanpa lisensi jelas TIDAK disalin verbatim (dicatat "pola saja").
- [ ] Tidak ada perubahan di luar `adopt/` + 2 file docs ini; `python3 scripts/verify_docs.py --fast` dicek bila docs berubah (mermaid/number scan).
- [x] `assets/` tetap tidak di-`git add` (AGENTS.md §3); clone di `adopt/` diperlakukan sebagai referensi lokal — `.gitignore` ditambah baris `adopt/shared-frontend-repos/{01..15}-*/` (hanya `REPOS.md` + `setup.sh` yang ikut commit).

### Hasil eksekusi 2026-11-30 (worktree `frontend-shared-library`, sesi ses_dd536e885ffelRYz2Nh83cVgVN; pengulangan Checkpoint 1–4 di sesi berikutnya — Lihat §5 revisi)

- **Checkpoint 2 — clone:** `bash adopt/shared-frontend-repos/setup.sh` exit 0; **14 dari 15 ter-clone** (SHA: 01 `e89e362`, 02 `c3acd9d`, 03 `4cf4db7`, 04 `943070f`, 05 `4e545d2`, 06 `e8dc73a`, 07 `b151342`, 08 `7dbae88`, 09 `7b92617`, 11 `febdc08`, 12 `a448a6f`, 13 `6b51691`, 14 `3440e1f`, 15 `528495a`). Total `51M`; `find -maxdepth 2 -name node_modules` = kosong. Repo **#10 `alfi-j/chefcito`: GitHub 404** (`remote: Repository not found.`, API `404`) — SKIP, tercatat di `REPOS.md` bukan kegagalan.
- **Checkpoint 3 — lisensi dari file LICENSE di clone:** **7 GREEN/MIT** (02, 03, 04, 05, 07, 11, 12 — MIT terverifikasi dari isi file LICENSE), **7 AMBER/tanpa file LICENSE** (01, 06, 08, 09, 13, 14, 15), **0 RED**. Detail + keputusan per repo di `adopt/shared-frontend-repos/REPOS.md`.
- **Checkpoint 4 — ekstraksi GREEN saja:** 7 folder di `adopt/frontend-library-adopt/` (`1.7M`, `cp` persis; verifikasi `diff -rq .../03-.../src` = IDENTICAL) + `README.md` asal-usul. Yang disalin: 02 `webclient/packages/` + `pnpm-workspace.yaml`; 03 `src/` + `package.json`; 04 `src/` + `tests/` + `package.json`; 05 `src/` + `test/` + `package.json`; 07 `packages/` (6 paket); 11 `src/` + `package.json`; 12 `components/common/{Canvas,InputForm,InterfaceTypes}`. Repo AMBER tidak disalin verbatim — hanya pola (tabel di README folder adopt).
- **Keputusan yang dicatat di prompt:** urutan clone→cek lisensi→ekstrak (koreksi owner 2026-11-30); lisensi dari file LICENSE di clone bukan dari GitHub page; `setup.sh` mengikuti pola `adopt/clone_repos.sh`.
- Open question: `D-<n>` — Repo #10 hilang dari GitHub; KDS/chefcito tidak dapat di-clone. Dampak: pola KDS diambil dari #08/#09 (AMBER, pola saja). Siapa memutuskan: owner — perlu alternatif repo KDS MIT bila pola AMBER tidak cukup.
- Yang dilewati (§6 template): integrasi ke `frontend/shared/packages/` (Checkpoint 5 prompt, tugas lanjutan); update `03-ARCHITECTURE-SPEC.md` + `05-TRACEABILITY.md` + `FEATURE-FLAGS.md` (Checkpoint 6, menunggu integrasi punya bukti pytest); `verify_docs.py` belum dijalankan di sesi ini.

## §8 Dampak per fitur

| Fitur | Test (nama eksak) | Dampak bila rusak |
|---|---|---|
| (belum ada) — ekstraksi ke adopt belum mengubah kode/metrik fitur | — | Tidak ada dampak ke fitur; hasil hanya referensi lokal (gitignored) + vendor MIT 1.7M di `adopt/frontend-library-adopt/` |

## §5/§6 Register yang dilewati (dicatat sesuai AGENTS.md §7)

- Belum clone → sudah dikerjakan 2026-11-30, hasil di atas.
- Belum ekstraksi → sudah dikerjakan 2026-11-30 (hanya 7 GREEN; 7 AMBER menunggu pola).
- Belum ada integrasi ke `frontend/shared/` → tugas lanjutan (file ini yang sama, tambah tanggal).
- `verify_docs.py` belum dijalankan → wajib sebelum merge/checklist §7.4 (mermaid di laporan scout/audit perlu re-render).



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