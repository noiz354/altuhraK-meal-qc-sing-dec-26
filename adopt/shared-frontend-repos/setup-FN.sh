#!/usr/bin/env bash
# setup-FN.sh — clone 15 referensi Track F–N (shallow, tanpa build/install)
# Urutan BENAR (koreksi owner 2026-11-30): clone DULU semua repo ke adopt/,
# lalu cek lisensi dari file LICENSE di clone, baru bawa yang dibutuhkan
# ke shared libraries. Clone TIDAK PERNAH ditahan oleh lisensi.
# Clone saja sesuai pola adopt/clone_repos.sh. Idempoten: SKIP bila .git sudah ada.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

clone() { # clone <url> <dir>
  if [ -d "$2/.git" ]; then echo "SKIP $2"; return; fi
  git clone --depth 1 "$1" "$2" && echo "OK $2" || echo "FAIL $2"
}

clone https://github.com/DeltaCircuit/react-media-recorder.git        "$ROOT/F01-react-media-recorder"
clone https://github.com/YZarytskyi/react-voice-visualizer.git         "$ROOT/F02-react-voice-visualizer"
clone https://github.com/wmik/use-media-recorder.git                   "$ROOT/F03-use-media-recorder"
clone https://github.com/zer0dt/react-audio-recorder.git               "$ROOT/F04-react-audio-recorder"
clone https://github.com/luan11/voice-recorder.git                     "$ROOT/F05-voice-recorder"
clone https://github.com/kentcdodds/kody-video.git                     "$ROOT/G01-kody-video"
clone https://github.com/anthonyrivas/react-media-tools.git            "$ROOT/G02-react-media-tools"
clone https://github.com/yapweijun1996/Screen-Recorder-React-JS-Frontend.git "$ROOT/G03-screen-recorder-react19"
clone https://github.com/TekiDeki/Video-Trim.git                       "$ROOT/G04-video-trim"
clone https://github.com/gumlet/react-hls-player.git                   "$ROOT/H01-react-hls-player"
clone https://github.com/yemson/react-ts-hls-player.git                "$ROOT/H02-react-ts-hls-player"
clone https://github.com/vilu85/offline-ts.git                         "$ROOT/I01-offline-ts"
clone https://github.com/minseong0324/connectivity-js.git              "$ROOT/I02-connectivity-js"
clone https://github.com/cure53/DOMPurify.git                         "$ROOT/J01-dompurify"
clone https://github.com/kkomelin/isomorphic-dompurify.git             "$ROOT/J02-isomorphic-dompurify"

echo "=== selesai ==="
find "$ROOT" -maxdepth 2 -name ".git" -prune -o -maxdepth 2 -print | sort
# lalu: untuk tiap dir, cat LICENSE (bila ada) dan SHA: git -C <dir> rev-parse --short HEAD → isi REPOS-FN.md
# Catatan 2026-11-30: H02 yemson/react-ts-hls-player 404 di GitHub (repo tidak ada) — SKIP, bukan kegagalan.
# G01 kody-video adalah RED (FSL-1.1-ALv2) — clone untuk pola saja, JANGAN diekstrak verbatim.
