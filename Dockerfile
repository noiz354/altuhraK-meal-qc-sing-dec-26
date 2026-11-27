# Meal QC — image runtime API (F01 foto + F03 voice)
#
# Build:  docker build -t meal-qc .
# Run:    docker run --rm -p 8000:8000 --env-file .env meal-qc
#
# Catatan: image ini hanya berisi API. Prototipe statis ada di docs/inspiration/
# dan dilayani terpisah (lihat docker-compose.yml service "web").

FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# libheif: dipakai pillow-heif untuk foto iPhone (HEIC).
# libpq5: dibutuhkan psycopg (pq wrapper). curl: dipakai HEALTHCHECK.
RUN apt-get update \
 && apt-get install -y --no-install-recommends libheif1 libpq5 curl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependensi lebih dulu supaya layer cache tidak rusak saat kode berubah.
COPY kitchen-qc/requirements.txt ./requirements.txt
RUN pip install -r requirements.txt

# Kode aplikasi
COPY kitchen-qc/app ./app

# Jalankan sebagai non-root
RUN useradd --create-home --uid 10001 mealqc \
 && mkdir -p /app/media \
 && chown -R mealqc:mealqc /app
USER mealqc

EXPOSE 8000

# Healthcheck memakai /openapi.json — endpoint ini sudah ada tanpa kode tambahan.
# /v1/health masih `planned` di docs/api/openapi.yaml, jadi jangan dipakai di sini.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8000/openapi.json -o /dev/null || exit 1

CMD ["python", "-m", "uvicorn", "app.api:create_app", "--factory", \
     "--host", "0.0.0.0", "--port", "8000"]
