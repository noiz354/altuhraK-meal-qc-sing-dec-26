#!/usr/bin/env bash
# Target: adopt/ (repo root). VisionTrack sudah ada & jalan -> jangan clone ulang.
# Sisa: clone 4 materi pelengkap, lalu integrasi end-to-end di atas VisionTrack.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# ── 1. VisionTrack sudah ada di adopt/yolo/VisionTrack -> jangan clone ──
if [[ -d "adopt/yolo/VisionTrack" ]]; then
  echo "EXISTS  adopt/yolo/VisionTrack (backend, sudah jalan) — skip clone"
else
  git clone --depth=1 https://github.com/oloyedev/VisionTrack.git adopt/yolo/VisionTrack
fi

# ── 2. Clone sisa (skip bila sudah ada) ────────────────────────────────────
for SLUG in \
  "sunilkmwtt/cctv" \
  "Vijayashok25/ai-smart-surveillance" \
  "vanshit14/Real-Time-Camera-Surveillance-Dashboard-with-Person-Detection" \
  "Ishan817/VigilEye" \
  ; do
  NAME="adopt/cctv-v2/$(basename "$SLUG")"
  if [[ -d "$NAME" ]]; then
    echo "EXISTS  $NAME — skip"
  else
    mkdir -p adopt/cctv-v2
    echo "CLONING $SLUG -> $NAME"
    git clone --depth=1 "https://github.com/${SLUG}.git" "$NAME" 2>&1 | tail -2
  fi
done

echo ""
echo "Selesai. Semua jalan LOKAL di WSL2 — tidak ada docker compose."
echo "Backend VisionTrack: adopt/yolo/VisionTrack"
echo "  MediaMTX binary: ./mediamtx-linux/mediamtx (unduh dulu dari GitHub releases)"
echo ""
echo "Port lokal (dicek tidak bentrok dengan stack mealqc 8023/5173-5179/5434/6379/5433):"
echo "  8554  RTSP server (mediamtx)"
echo "  8888  HLS       (mediamtx)"
echo "  8889  WebRTC    (mediamtx)"
echo "  8106  Streamlit dashboard (detect.py hasil)"
echo "  8108  ingest.py  (upload web -> videos/ -> RTSP)"
echo "  8109  live.py    (getUserMedia -> WHIP -> MediaMTX)"
echo "  5433  PostgreSQL host (mealqc)"
echo ""
echo "Urutan jalan (4 terminal, semua localhost):"
echo "  1) cd adopt/yolo/VisionTrack/mediamtx-linux && ./mediamtx"
echo "  2) python3 ingest.py --port 8108"
echo "  3) python3 live.py --port 8109"
echo "  4) streamlit :8106 + python3 detect.py"
echo ""
echo "Direktori hasil:"
ls -1 adopt/yolo/ adopt/cctv-v2/ 2>/dev/null | sed 's/^/  /'
