#!/bin/bash
# Build + push image Meal QC ke Artifact Registry.
# Dijalankan dari ROOT repo, setelah `terraform apply` fondasi (registry + secret).
# Pakai atribut skill wajib untuk tiap gcloud:
export CLOUDSDK_METRICS_REQUEST_ATTRIBUTION="agent-skills/1.0 (skill:cloud-run-basics)"
set -euo pipefail
cd "$(dirname "$0")/.."
cd infra/terraform/gcp
REG=$(terraform output -raw registry)
KEY=$(gcloud secrets versions access latest --secret=mealqc-qc-api-key)
cd - >/dev/null
gcloud auth configure-docker "${REG%%/*}" --quiet
docker build -t "$REG/api:latest" . && docker push "$REG/api:latest"
docker build -f infra/cctv-worker/Dockerfile -t "$REG/cctv-worker:latest" . && docker push "$REG/cctv-worker:latest"
for app in owner dapur sekolah sopir public admin medis; do
  docker build -f frontend/cloudrun/Dockerfile --build-arg APP="$app" --build-arg VITE_API_KEY="$KEY" \
    -t "$REG/frontend-$app:latest" . && docker push "$REG/frontend-$app:latest"
done
echo "Selesai — lanjut: terraform apply penuh di infra/terraform/gcp"
