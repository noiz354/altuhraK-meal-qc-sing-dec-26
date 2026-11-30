# --- Cloud SQL PostgreSQL 17 + pgvector (pengganti container pgvector/pgvector:pg17) ---
resource "random_password" "db" {
  length  = 32
  special = false
}

resource "google_sql_database_instance" "pg" {
  name             = "${var.name}-pg"
  region           = var.region
  database_version = "POSTGRES_17"
  # Lomba: boleh dihapus. Ubah ke true sebelum data sungguhan masuk.
  deletion_protection = false

  settings {
    edition           = "ENTERPRISE"
    tier              = local.prod ? "db-custom-1-3840" : "db-g1-small"
    availability_type = "ZONAL"
    disk_type         = "PD_SSD"
    disk_size         = local.prod ? 20 : 10
    disk_autoresize   = true
    user_labels       = local.labels

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.vpc.id
      ssl_mode        = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = local.prod
      start_time                     = "19:00" # 02.00 WIB

      backup_retention_settings {
        retained_backups = 7
      }
    }

    # pgvector didukung Cloud SQL; extension dibuat oleh aplikasi/migrasi (CREATE EXTENSION vector).
    insights_config {
      query_insights_enabled = true
    }
  }

  depends_on = [google_service_networking_connection.psa]
}

resource "google_sql_database" "mealqc" {
  name     = "mealqc"
  instance = google_sql_database_instance.pg.name
}

resource "google_sql_user" "app" {
  name     = "mealqc"
  instance = google_sql_database_instance.pg.name
  password = random_password.db.result
}

# --- Valkey / Redis (cache + antrean ARQ + Redis Streams CCTV) ---
# Profil produksi: Memorystore for Redis 7.2 (protokol kompatibel Valkey).
# Profil hemat: container valkey/valkey:8 di VM edge (lihat vm.tf), 0 biaya tambahan.
resource "google_redis_instance" "cache" {
  count              = local.prod ? 1 : 0
  name               = "${var.name}-cache"
  region             = var.region
  tier               = "BASIC"
  memory_size_gb     = 1
  redis_version      = "REDIS_7_2"
  connect_mode       = "PRIVATE_SERVICE_ACCESS"
  authorized_network = google_compute_network.vpc.id
  labels             = local.labels

  depends_on = [google_service_networking_connection.psa]
}

# --- Cloud Storage: foto QC, frame pantau, rekaman CCTV, bukti nota ---
# Dipasang ke Cloud Run sebagai volume (Cloud Storage FUSE), jadi kode yang menulis
# ke MEDIA_DIR / LIVE_MEDIA_DIR tidak perlu diubah.
resource "google_storage_bucket" "media" {
  name                        = "${var.project_id}-${var.name}-media"
  location                    = var.region
  storage_class               = "STANDARD"
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  force_destroy               = !local.prod
  labels                      = local.labels

  lifecycle_rule {
    condition {
      age            = var.retention_days.qc_photo
      matches_prefix = ["qc/"]
    }
    action {
      type = "Delete"
    }
  }

  lifecycle_rule {
    condition {
      age            = var.retention_days.live
      matches_prefix = ["live/"]
    }
    action {
      type = "Delete"
    }
  }

  lifecycle_rule {
    condition {
      age            = var.retention_days.recording
      matches_prefix = ["recordings/"]
    }
    action {
      type = "Delete"
    }
  }
}
