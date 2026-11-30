# Meal QC — Google Cloud + Terraform (estimasi, belum di-apply)

Sumber: `docs/research/GCP-Terraform-Meal-QC.pdf` (1 Desember 2026).
Region **asia-southeast2** (Jakarta) agar data sekolah/siswa tetap di Indonesia.
Dua profil: `hemat` (default, ±$5,9/hari ≈ Rp 94 rb) dan `produksi` (±$11,2/hari ≈ Rp 179 rb).

## Arsitektur

```mermaid
flowchart LR
  U[Browser / HP] --> P[7 PWA · Cloud Run nginx]
  P -- "/v1/" --> A[API FastAPI · Cloud Run]
  A --> G[Gemini API]
  A <--> S[(Cloud SQL Postgres 17 + pgvector)]
  A <--> R[Memorystore Redis 7.2 / Valkey di VM]
  A <--> B[(Cloud Storage · /mnt/media)]
  V[VM edge e2-standard-2] ---|MediaMTX RTSP→HLS| V
  V ---|worker YOLO + ARQ| A
  R -.-|RTSP dari NVR| V
```

## Langkah deploy

```bash
cd infra/terraform/gcp
cp terraform.tfvars.example terraform.tfvars # isi project_id + llm_api_key
gcloud auth application-default login
terraform init

# 1) Fondasi: registry, jaringan, database, secret
terraform apply -target=google_artifact_registry_repository.images \
  -target=google_sql_database_instance.pg -target=google_secret_manager_secret_version.app

# 2) Build + push image dari root repo
REG=$(terraform output -raw registry)
gcloud auth configure-docker ${REG%%/*}
docker build -t $REG/api:latest . && docker push $REG/api:latest
docker build -f infra/cctv-worker/Dockerfile -t $REG/cctv-worker:latest . && docker push $REG/cctv-worker:latest
KEY=$(gcloud secrets versions access latest --secret=mealqc-qc-api-key)
for app in owner dapur sekolah sopir public admin medis; do
  docker build -f frontend/cloudrun/Dockerfile --build-arg APP=$app --build-arg VITE_API_KEY=$KEY \
    -t $REG/frontend-$app:latest . && docker push $REG/frontend-$app:latest
done

# 3) Sekali saja, di Cloud SQL Studio (user mealqc):
#    CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pgcrypto;

# 4) Sisanya
terraform apply
terraform output frontend_urls
```

## Isi file

| File | Isi |
|---|---|
| `versions.tf` | Provider google ~> 6.0 dan random, backend GCS opsional |
| `variables.tf` | Project, region Jakarta, profil hemat/produksi, model Gemini, retensi, CIDR kamera, knob runtime |
| `main.tf` | API GCP yang diaktifkan, Artifact Registry, pilihan profil |
| `network.tf` | VPC, Private Services Access, firewall (SSH via IAP, RTSP kamera, HLS) |
| `data.tf` | Cloud SQL, Memorystore (produksi), bucket media + lifecycle 30/30/7 hari |
| `secrets.tf` | Secret Manager: DATABASE_URL, LLM_API_KEY, ADMIN_TOKEN, QC_API_KEY, WEBHOOK_SECRET |
| `iam.tf` | Service account per beban kerja, hak minimum |
| `cloudrun.tf` | API + 7 PWA di Cloud Run (env lengkap dari config.py) |
| `vm.tf` + `edge-startup.sh.tftpl` | VM edge: MediaMTX, worker CCTV, worker ARQ, Valkey (hemat) |
| `monitoring.tf` | Uptime check /v1/health, alert email, budget bulanan (opsional) |
| `outputs.tf` | URL API dan PWA, registry, bucket, IP VM |
| `config.example.env` | Referensi semua variabel `app/config.py` (bukan yang dibaca aplikasi) |
| `terraform.tfvars.example` | Template tfvars (project_id + llm_api_key) |
| `scripts/build-images.sh` | Build + push 9 image (api, cctv, 7 frontend) — untuk teman yang publish |

## Catatan (Belum pasti / perlu keputusan)

- Tarif Jakarta belum dicek di Pricing Calculator resmi (±25% perkiraan).
- Gemini lewat Vertex AI Jakarta belum dicek; sekarang Gemini API dengan kunci.
- Kunci API ikut dibundel ke JS frontend (`VITE_API_KEY`), seperti sekarang. Produksi perlu login staf (ADR-0007).
- HLS belum punya auth/HTTPS di `mediamtx.yml`; port 8888/8889 tertutup sampai `viewer_source_cidrs` diisi.
- Nama model `gemini-2.5-*` di `variables.tf` dipertahankan sesuai PDF (keputusan user 2026-12-01, OQ-GCP-5). Skill `gemini-api-dev` mengklaim 2.5 deprecated dan menyarankan 4.x/3.5 — belum diverifikasi ke docs resmi dan belum dicek dampak biaya/perilaku; revisi setelah cek resmi.

## Publish (untuk teman yang publish)

Build + push image tidak dilakukan di sesi ini (instruksi user 2026-12-01). Gunakan `scripts/build-images.sh` dari root repo setelah `terraform apply` fondasi. Semua perintah `gcloud` memakai prefix atribusi skill:

```bash
export CLOUDSDK_METRICS_REQUEST_ATTRIBUTION="agent-skills/1.0 (skill:cloud-run-basics)"
```
