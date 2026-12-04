# Secret Manager (P2: secret hanya dari env). Config backend fail-closed saat
# ENV=CLOUD: LLM_API_KEY, WEBHOOK_SECRET, ADMIN_TOKEN wajib ada dan bukan "dev-".
# Catatan: nilai yang dibangkitkan di sini ikut tersimpan di state Terraform;
# simpan state di bucket GCS terenkripsi dengan akses terbatas.
resource "random_password" "admin_token" {
  length  = 40
  special = false
}

resource "random_password" "webhook_secret" {
  length  = 48
  special = false
}

# Enkripsi MediaMTX: sertifikat self-sign dibuat sekali di startup VM edge,
# bukan random_password. Secret auth dibangkitkan untuk 3 user MediaMTX.
resource "random_password" "mediamtx_camera" {
  length  = 32
  special = false
}

resource "random_password" "mediamtx_viewer" {
  length  = 32
  special = false
}

resource "random_password" "mediamtx_api" {
  length  = 32
  special = false
}

locals {
  database_url = "postgresql://${google_sql_user.app.name}:${random_password.db.result}@${google_sql_database_instance.pg.private_ip_address}:5432/${google_sql_database.mealqc.name}?sslmode=require"

  secrets = {
    DATABASE_URL   = local.database_url
    LLM_API_KEY    = var.llm_api_key
    # P1: registry provider dibedakan per vendor — OPENROUTER_KEY (cadangan
    # deepseek) vs GOOGLE_API_KEY (utama gemini-flash-lite-latest).
    # Keduanya dibaca via providers.api_key_for() dari env, bukan config.py.
    OPENROUTER_KEY = var.llm_api_key
    GOOGLE_API_KEY = var.google_api_key
    ADMIN_TOKEN    = random_password.admin_token.result
    QC_API_KEY     = random_password.admin_token.result
    WEBHOOK_SECRET = random_password.webhook_secret.result
    # MediaMTX auth (hlsEncryption/webrtcEncryption di mediamtx.yml)
    MEDIAMTX_CAMERA_PASS = random_password.mediamtx_camera.result
    MEDIAMTX_VIEWER_PASS = random_password.mediamtx_viewer.result
    MEDIAMTX_API_PASS    = random_password.mediamtx_api.result
    # S3 eksternal (MinIO di VPS mabaryx) — hanya dipakai bila s3_endpoint_url diisi.
    S3_ACCESS_KEY = var.s3_access_key
    S3_SECRET_KEY = var.s3_secret_key
  }
}

resource "google_secret_manager_secret" "app" {
  for_each  = toset(keys(local.secrets))
  secret_id = "${var.name}-${lower(replace(each.key, "_", "-"))}"
  labels    = local.labels

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "app" {
  for_each    = toset(keys(local.secrets))
  secret      = google_secret_manager_secret.app[each.key].id
  secret_data = local.secrets[each.key]
}
