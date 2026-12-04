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
# G6/G7: edge untuk MTX_HLS_URL/MTX_WHIP_URL + VITE_HLS_BASE di PWA.
EDGE_IP=$(terraform output -raw edge_public_ip 2>/dev/null || echo "")
EDGE_DNS=$(grep -o 'edge_dns *= *"[^"]*"' terraform.tfvars 2>/dev/null | sed 's/.*"*"\([^"]*\)"*$/\1/' || true)
EDGE_HOST=${EDGE_DNS:-$EDGE_IP}
# X3/G7: VITE_HLS_BASE build-time (URL publik edge).
VITE_HLS_BASE=${EDGE_HOST:+http://$EDGE_HOST:8888}
cd - >/dev/null
gcloud auth configure-docker "${REG%%/*}" --quiet
docker build -t "$REG/api:latest" . && docker push "$REG/api:latest"
docker build -f infra/cctv-worker/Dockerfile -t "$REG/cctv-worker:latest" . && docker push "$REG/cctv-worker:latest"
for app in owner dapur sekolah sopir public admin medis; do
  docker build -f frontend/cloudrun/Dockerfile --build-arg APP="$app" --build-arg VITE_API_KEY="$KEY" \
    --build-arg VITE_HLS_BASE="$VITE_HLS_BASE" \
    -t "$REG/frontend-$app:latest" . && docker push "$REG/frontend-$app:latest"
done
echo "Selesai — lanjut: terraform apply penuh di infra/terraform/gcp"
