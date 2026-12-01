# Image worker CCTV (YOLOv8n + ByteTrack, CPU) untuk VM edge GCP.
# Build dari root repo: docker build -f infra/cctv-worker/Dockerfile -t <registry>/cctv-worker .
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1

# libgl1/libglib2.0-0: dibutuhkan opencv; ffmpeg: baca RTSP dari MediaMTX.
RUN apt-get update \
  && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 ffmpeg \
  && rm -rf /var/lib/apt/lists/*

# Torch CPU saja (tanpa CUDA) supaya image tetap kecil.
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision \
  && pip install ultralytics opencv-python-headless "redis==5.3.1" "psycopg[binary]==3.3.9"

WORKDIR /app
COPY infra/cctv-worker/worker.py ./worker.py
RUN useradd --create-home --uid 10001 cctv && chown -R cctv /app
USER cctv

ENTRYPOINT ["python", "worker.py"]
