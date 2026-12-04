# --- API FastAPI (Dockerfile root) di Cloud Run ---
locals {
  # DNS edge untuk MTX_HLS_URL/MTX_WHIP_URL (gate G6). Kosong = fallback ke IP publik edge.
  edge_host = var.edge_dns != "" ? var.edge_dns : google_compute_address.edge_public.address
  api_env = merge(
    {
      ENV                   = "CLOUD"
      KC_ENV                = "production"
      VALKEY_HOST           = local.valkey_host
      VALKEY_PORT           = local.valkey_port
      VALKEY_DB             = "0"
      LLM_BASE_URL          = var.llm_base_url
      MEDIA_DIR             = "/mnt/media/qc"
      LIVE_MEDIA_DIR        = "/mnt/media/live"
      CORS_ORIGINS          = join(",", var.cors_origins)
      OTEL_SERVICE_NAME     = "meal-qc-api"
      API_PORT              = tostring(var.api_port)
      APP_TITLE             = "Kitchen QC"
      APP_VERSION           = "0.1.0"
      CACHE_ENABLED         = "true"
      RATE_LIMIT_PER_MINUTE = "120"
      RATE_LIMIT_WINDOW_S   = "60"
      HMAC_TOLERANCE_S      = "300"
      ALLOWED_UPLOAD_EXTS   = "jpg,jpeg,png,heic"
      ALLOWED_AUDIO_EXTS    = "ogg,wav,m4a"
      LIVE_ENABLED          = "false"
      LIVE_RETENTION_DAYS   = "30"
      F07_NL_SQL_ENABLED    = "true"
      MAX_UPLOAD_MB         = tostring(var.max_upload_mb)
      MAX_AUDIO_SECONDS     = tostring(var.max_audio_seconds)
      # G6: MediaMTX edge (X1/X2) — Cloud Run akses via VPC internal 8888/8889,
      # bukan 127.0.0.1:19888/19889 dari config.py.
      # mtx_public_base kosong = internal VPC; diisi = Funnel publik (Pilihan 1).
      MTX_HLS_URL  = var.mtx_public_base != "" ? "${var.mtx_public_base}/hls" : "http://${local.edge_host}:8888"
      MTX_WHIP_URL = var.mtx_public_base != "" ? "${var.mtx_public_base}/whip" : "http://${local.edge_host}:8889"
      # G9: object storage eksternal (opsional). Kosong = nonaktif.
      S3_ENABLED         = var.s3_endpoint_url != "" ? "true" : "false"
      S3_ENDPOINT_URL    = var.s3_endpoint_url
      S3_REGION          = var.s3_region
      S3_BUCKET_FRAMES   = var.s3_bucket_frames
      S3_BUCKET_PHOTOS   = var.s3_bucket_photos
      S3_BUCKET_VIDEOS   = var.s3_bucket_videos
      S3_BUCKET_AUDIOS   = var.s3_bucket_audios
      S3_BUCKET_INVOICES = var.s3_bucket_invoices
    },
    var.models,
  )
}

resource "google_cloud_run_v2_service" "api" {
  name                = "${var.name}-api"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false
  labels              = local.labels

  template {
    service_account                  = google_service_account.api.email
    execution_environment            = "EXECUTION_ENVIRONMENT_GEN2" # wajib untuk volume Cloud Storage
    timeout                          = "300s"                       # unggah video/nota besar
    max_instance_request_concurrency = 40

    scaling {
      min_instance_count = local.prod ? 1 : 0
      max_instance_count = local.prod ? 5 : 2
    }

    vpc_access {
      egress = "PRIVATE_RANGES_ONLY" # ke Cloud SQL/Valkey lewat VPC; Gemini API lewat internet
      network_interfaces {
        network    = google_compute_network.vpc.id
        subnetwork = google_compute_subnetwork.main.id
      }
    }

    volumes {
      name = "media"
      gcs {
        bucket    = google_storage_bucket.media.name
        read_only = false
      }
    }

    containers {
      image = local.api_img

      ports {
        container_port = var.api_port
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "2Gi" # phoenix + litellm + google-adk + onnxruntime (Piper TTS lokal)
        }
        cpu_idle          = true # bayar CPU hanya saat ada request
        startup_cpu_boost = true # import modul berat saat cold start
      }

      dynamic "env" {
        for_each = local.api_env
        content {
          name  = env.key
          value = env.value
        }
      }

      dynamic "env" {
        for_each = google_secret_manager_secret.app
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = env.value.secret_id
              version = "latest"
            }
          }
        }
      }

      volume_mounts {
        name       = "media"
        mount_path = "/mnt/media"
      }

      startup_probe {
        http_get {
          path = "/v1/health"
        }
        initial_delay_seconds = 10
        period_seconds        = 10
        timeout_seconds       = 5
        failure_threshold     = 18 # beri waktu ~3 menit untuk import pertama
      }

      liveness_probe {
        http_get {
          path = "/v1/health"
        }
        period_seconds    = 30
        failure_threshold = 3
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_iam_member.api,
    google_secret_manager_secret_version.app,
    google_storage_bucket_iam_member.media_api,
  ]
}

# API punya auth sendiri (X-Api-Key / token staf), jadi endpoint Cloud Run publik.
resource "google_cloud_run_v2_service_iam_member" "api_public" {
  name     = google_cloud_run_v2_service.api.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# --- 7 PWA: nginx statis + proxy /v1 ke API (frontend/cloudrun/Dockerfile) ---
resource "google_cloud_run_v2_service" "web" {
  for_each            = toset(var.frontend_apps)
  name                = "${var.name}-${each.key}"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false
  labels              = merge(local.labels, { pwa = each.key })

  template {
    service_account                  = google_service_account.web.email
    max_instance_request_concurrency = 200

    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }

    containers {
      image = "${local.fe_pref}-${each.key}:${var.image_tag}"

      ports {
        container_port = 8080
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "256Mi"
        }
        cpu_idle = true
      }

      env {
        name  = "API_UPSTREAM"
        value = trimprefix(google_cloud_run_v2_service.api.uri, "https://")
      }

      # G7: MediaMTX edge untuk nginx /hls/ proxy (X3).
      env {
        name  = "MTX_UPSTREAM"
        value = local.edge_host
      }
    }
  }
}

resource "google_cloud_run_v2_service_iam_member" "web_public" {
  for_each = google_cloud_run_v2_service.web
  name     = each.value.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
