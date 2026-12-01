#!/bin/bash
# VisionTrack detect_live permanen (HEADLESS). Jalankan detect_live.py --path cctv.
# DB Postgres 5433 mealqc, .venv VisionTrack, output ke log.
set -e
VT_DIR="/home/norman2/ai-builder-cup-26-hackathon/adopt/yolo/VisionTrack"
VT_PY="$VT_DIR/.venv/bin/python"
LOG="${VT_LOG:-/home/norman2/ai-builder-cup-26-hackathon/adopt/yolo/VisionTrack/detect_live.log}"
exec "$VT_PY" "$VT_DIR/detect_live.py" --path cctv --headless >> "$LOG" 2>&1
