#!/usr/bin/env bash
# setup.sh — clone 15 referensi frontend (shallow, tanpa build/install)
# Urutan BENAR (koreksi owner 2026-11-30): clone DULU semua repo ke adopt/,
# lalu cek lisensi dari file LICENSE di clone, baru bawa yang dibutuhkan
# ke shared libraries. Clone TIDAK PERNAH ditahan oleh lisensi.
# Clone saja sesuai pola adopt/clone_repos.sh (uber/netflix).
# Idempoten: SKIP bila .git sudah ada.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

clone() { # clone <url> <dir>
  if [ -d "$2/.git" ]; then echo "SKIP $2"; return; fi
  git clone --depth 1 "$1" "$2" && echo "OK $2" || echo "FAIL $2"
}

clone https://github.com/krischimk/prio.git                                                      "$ROOT/01-krischimk-prio"
clone https://github.com/PasinduUmayanga/feature-react-vite-monorepo-sample.git                  "$ROOT/02-pasinduumayanga-monorepo-sample"
clone https://github.com/alx/react-bounding-box.git                                               "$ROOT/03-alx-react-bounding-box"
clone https://github.com/sumthedev/offline-react-queue.git                                         "$ROOT/04-sumthedev-offline-react-queue"
clone https://github.com/abdussamadbello/dexie-sync-kit.git                                        "$ROOT/05-abdussamadbello-dexie-sync-kit"
clone https://github.com/trungung/shadcn-vite-react-typescript-monorepo.git                       "$ROOT/06-trungung-shadcn-vite-monorepo"
clone https://github.com/firxworx/vite-shadcn-workspace.git                                        "$ROOT/07-firxworx-vite-shadcn-workspace"
clone https://github.com/XxRAYDExX/Kitchen-Display-System.git                                      "$ROOT/08-xxraydexx-kitchen-display"
clone https://github.com/DhanushBattu/Hotel-management.git                                         "$ROOT/09-dhanushbattu-hotel-management"
clone https://github.com/alfi-j/chefcito.git                                                       "$ROOT/10-alfi-j-chefcito"
clone https://github.com/dansreis/react-canvas-annotator.git                                       "$ROOT/11-dansreis-react-canvas-annotator"
clone https://github.com/devjanar/react-typescript-2d-bounding-box.git                             "$ROOT/12-devjanar-react-typescript-2d-bounding-box"
clone https://github.com/ShubhamSahaniNitkkr/offline-first-task-management-app.git                  "$ROOT/13-shubhamsahani-offline-first-task"
clone https://github.com/vamsi-krishna2580/offlinesync.git                                         "$ROOT/14-vamsi-krishna-offlinesync"
clone https://github.com/ghilaslinz/Playwirght-accessibility-script.git                             "$ROOT/15-ghilaslinz-playwright-accessibility"

echo "=== selesai ==="
find "$ROOT" -maxdepth 2 -name ".git" -prune -o -maxdepth 2 -print | sort
# lalu: untuk tiap dir, cat LICENSE (bila ada) dan SHA: git -C <dir> rev-parse --short HEAD → isi REPOS.md
