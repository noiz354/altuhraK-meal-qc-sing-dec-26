#!/bin/bash
# Publisher permanen: loop video test -> RTSP cctv (path yg sama dgn kamera nyata nanti).
# Pakai adopt/yolo/VisionTrack/videos/cctv_test.mp4. Permanent via systemd user service
# (scripts/cctv/mealqc-rtsp-publish.service) atau compose service bila ada.
set -e
SRC="${RTSP_TEST_VIDEO:-/home/norman2/ai-builder-cup-26-hackathon/adopt/yolo/VisionTrack/videos/cctv_test.mp4}"
URL="${RTSP_URL:-rtsp://127.0.0.1:8554/cctv}"
exec ffmpeg -re -stream_loop -1 -i "$SRC" -c:v libx264 -preset veryfast -tune zerolatency -pix_fmt yuv420p -f rtsp -rtsp_flags listen "$URL"
