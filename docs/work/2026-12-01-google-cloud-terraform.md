# Google Cloud + Terraform infra — 2026-12-01

Status: **Selesai (belum di-apply, belum publish image)** · Pemilik: Norman / agen
Terkait: `docs/research/GCP-Terraform-Meal-QC.pdf` · `docs/03-ARCHITECTURE-SPEC.md` §3 · branch `feat/terraform-gcp` di worktree `google-cloud-infra`

## 1. Tujuan

Menyalin kode Terraform GCP dari lampiran `docs/research/GCP-Terraform-Meal-QC.pdf` ke repo sebagai `infra/terraform/gcp/` (+ `frontend/cloudrun/`, `infra/cctv-worker/Dockerfile`) agar siap di-apply teman yang publish, dan membuktikan kodenya valid dengan `terraform validate`.

## 2. Perubahan

| File | Perubahan |
|---|---|
| `infra/terraform/gcp/*.tf` (11 file) | Salinan lampiran PDF: versions, variables, main, network, data, secrets, iam, cloudrun, vm, monitoring, outputs — region asia-southeast2, profil hemat/produksi. Sesi ini melengkapi env runtime dari `config.py` dan `config.example.env` (semua knob: rate limit, CORS, cache, HMAC, live, F07, RAG, voice note, rute, observability) serta variabel `api_port` / `max_upload_mb` / `max_audio_seconds` |
| `infra/terraform/gcp/edge-startup.sh.tftpl` | Startup VM edge: MediaMTX, worker ARQ, worker CCTV, Valkey (hemat) |
| `infra/terraform/gcp/terraform.tfvars.example` | Template tfvars (project_id + llm_api_key) |
| `infra/terraform/gcp/config.example.env` | Referensi semua variabel runtime yang dibaca `app/config.py` (bukan yang dibaca aplikasi) |
| `scripts/build-images.sh` | Build + push 9 image (api, cctv-worker, 7 frontend) — untuk teman yang publish |
| `infra/terraform/gcp/README.md` | Arsitektur (mermaid), langkah deploy, isi file, catatan belum pasti |
| `frontend/cloudrun/Dockerfile` | Image PWA nginx + proxy /v1 ke API (port 8080) |
| `frontend/cloudrun/nginx.conf.template` | Template nginx (envsubst API_UPSTREAM) |
| `infra/cctv-worker/Dockerfile` | Image worker CCTV YOLOv8n CPU (baruh; `worker.py` sudah ada) |
| `.gitignore` | Ignore `terraform.tfvars`, `terraform.tfstate*`, `.terraform/` di `infra/terraform/gcp/` |

Perbaikan dua bug bawaan kode PDF (§4).

## 3. Bukti

```bash
cd infra/terraform/gcp
terraform fmt -recursive            # exit 0 (cloudrun.tf, variables.tf diformat)
terraform init -input=false -no-color # exit 0 — provider google 6.50.0 + random 3.9.1 terpasang
terraform validate                  # Success! The configuration is valid. (exit 0)
terraform fmt -check -diff          # exit 0

./render-diagrams.sh                # blok 62, gagal 0, svg 120 (exit 0)
```

pytest (via venv lama `/home/norman2/ai-builder-cup-26-hackathon/.venv/bin/python`, `ENV=LOCAL DATABASE_URL=...`):
`416 passed, 1 skipped, 6 failed` — 6 kegagalan sama sebelum/sesudah perubahan ini (diuji ulang via `git stash` → 6 failed identik): `test_api_layar_backend::test_01_menu_plan_unverified`, `test_01b_menu_plan_body_and_idempotency`, `test_golden_f01::test_golden_accuracy_at_least_18_of_20`, `test_provider_free_models::test_openrouter_free_models_listed`, `test_providers_endpoint_exposes_free_models`, `test_providers_registry::test_create_list_update_delete_provider`. Catatan: `python3 -m pytest` langsung gagal koleksi karena `pillow_heif` hanya ada di venv lama — bukan karena kode ini.
`verify_docs.py` mentah gagal hanya karena pytest env itu (`No module named 'pillow_heif'`); setelah difilter, mermaid + semua gate lain PASS.

```mermaid
flowchart LR
  U[Browser / HP] --> P[7 PWA · Cloud Run]
  P -- "/v1/" --> A[API FastAPI · Cloud Run]
  A --> G[Gemini API]
  A <--> S[(Cloud SQL PG17 + pgvector)]
  A <--> B[(Cloud Storage)]
  V[VM edge] --> M[MediaMTX + YOLO + ARQ]
```

## 4. Keputusan

- **Dua bug PDF diperbaiki, bukan disalin mentah:** `google_sql_database_instance.pg` pakai `region` (bukan `location` — provider google ~6.0 menolak `location`); `volume_mounts`/`startup_probe`/`liveness_probe` dipindah ke dalam blok `containers` Cloud Run v2 (provider menolak blok di level `template`). Tanpa perbaikan ini `terraform validate` gagal.
- **Tidak build Docker image di lokal** — sesuai instruksi user 2026-12-01: build + push image dilakukan teman yang publish (langkah §7). `scripts/build-images.sh` disiapkan agar langkahnya satu perintah.
- **README.md di `infra/terraform/gcp/`** mencatat arsitektur + langkah deploy, karena §7.2 mewajibkan README untuk pekerjaan deploy/ops (work log + README; secret tidak ditulis).
- **Model 2.5 dipertahankan** (keputusan eksplisit user 2026-12-01): klaim deprecated `gemini-api-dev` dicatat sebagai OQ-GCP-5, tidak diganti sebelum dicek ke docs resmi.
- **Atribusi skill GCP wajib** di commandes teman yang publish: tiap perintah `gcloud` harus memakai prefix `CLOUDSDK_METRICS_REQUEST_ATTRIBUTION="agent-skills/1.0 (skill:cloud-run-basics)"` (wajib per skill `cloud-run-basics`).

## 5. Open question

- `OQ-GCP-1` — Tarif Jakarta per layanan belum dicek di Google Cloud Pricing Calculator; estimasi hemat ±$5,9/hari, produksi ±$11,2/hari (±25%). Dampak: budget bulanan. Pemutus: teman yang publish.
- `OQ-GCP-2` — Gemini lewat Vertex AI Jakarta (tanpa kunci statis) belum dicek; sekarang Gemini API dengan kunci. Dampak: keputusan secret. Pemutus: tim.
- `OQ-GCP-3` — HLS kamera belum auth/HTTPS di `infra/mediamtx/mediamtx.yml`; port 8888/8889 tertutup sampai `viewer_source_cidrs` diisi. Dampak: viewer CCTV publik belum bisa dibuka. Pemutus: tim.
- `OQ-GCP-5` — Nama model `gemini-2.5-*` dipertahankan sesuai PDF (keputusan user 2026-12-01). Skill `gemini-api-dev` mengklaim 2.5 deprecated dan menyarankan 4.x/3.5 — belum dicek ke docs resmi dan belum dinilai dampak biaya/perilaku. Revisi setelah cek resmi; jangan ganti diam-diam sebelum itu.

## 6. Yang dilewati (wajib bila ada)

- **Build/push Docker image tidak dijalankan di lokal** — instruksi user 2026-12-01: dilakukan teman yang publish. Tindak lanjut: §7.
- **`terraform apply` tidak dijalankan** — belum ada project GCP + kunci Gemini; estimasi biaya belum terverifikasi per region (OQ-GCP-1).
- **6 test pytest gagal pre-existing** (terdaftar di §3) — bukan dari perubahan infra ini; perlu tindak lanjut terpisah di work log AT-11 / provider registry bila ingin `verify_docs.py` penuh PASS.
- **Skill `gemini-interactions-api` tidak terpasang** — tidak ada di repo `google-gemini/gemini-skills` (hanya 4 skill di sana; error `SKILLS_NO_MATCHING_SKILLS`); dikecualikan dari daftar yang diminta.

## 7. Next step

- [ ] Teman yang publish: isi `terraform.tfvars` (project_id + llm_api_key), `terraform init`, apply fondasi (target registry+SQL+secret), jalankan `scripts/build-images.sh`, `CREATE EXTENSION vector/pgcrypto`, `terraform apply` penuh, `terraform output frontend_urls`. Ingat prefix atribusi skill untuk tiap `gcloud` (lihat §4).
- [ ] Commit + push branch `feat/terraform-gcp` (semua file staged, belum commit di sesi ini).
- [ ] Cek `gemini-2.5-*` ke docs resmi sebelum ganti model (OQ-GCP-5); cek tarif Jakarta (OQ-GCP-1); isi `viewer_source_cidrs` + auth HLS sebelum buka viewer publik (OQ-GCP-3).

## 8. Dampak per fitur

Tidak ada fitur aplikasi yang disentuh — infra baru, belum di-apply, belum ada test. Tabel ini dicatat agar tidak diklaim selesai: bila Terraform ini di-apply dan rusak, dampaknya baru ke deploy (API/PWA tidak naik, VM edge tidak jalan). Test eksak: tidak ada; bukti = `terraform validate` §3.
