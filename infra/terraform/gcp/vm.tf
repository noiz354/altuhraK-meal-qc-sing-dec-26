# VM edge: beban yang tidak cocok untuk Cloud Run (proses 24 jam + koneksi RTSP terus-menerus).
# - MediaMTX: RTSP dari kamera dapur -> HLS/WebRTC + rekaman segmen (infra/mediamtx/mediamtx.yml)
# - Worker CCTV YOLOv8n CPU (infra/cctv-worker) -> Redis Streams -> Postgres alerts
# - Worker ARQ (vision/stt/ocr/menu/triage/webhook) dari image API yang sama
# - Valkey (hanya profil hemat; profil produksi memakai Memorystore)
resource "google_compute_address" "edge_internal" {
  name         = "${var.name}-edge-internal"
  region       = var.region
  subnetwork   = google_compute_subnetwork.main.id
  address_type = "INTERNAL"
  address      = "10.20.0.10"
}

resource "google_compute_address" "edge_public" {
  name   = "${var.name}-edge-public"
  region = var.region
}

locals {
  edge_startup = templatefile("${path.module}/edge-startup.sh.tftpl", {
    region         = var.region
    registry_host  = "${var.region}-docker.pkg.dev"
    api_image      = local.api_img
    cctv_image     = "${local.registry}/cctv-worker:${var.image_tag}"
    run_valkey     = !local.prod
    valkey_host    = local.prod ? local.valkey_host : "127.0.0.1"
    valkey_port    = local.valkey_port
    media_bucket   = google_storage_bucket.media.name
    secret_prefix  = var.name
    llm_base_url   = var.llm_base_url
    models         = var.models
    edge_public_ip = google_compute_address.edge_public.address
    edge_host      = var.edge_dns != "" ? var.edge_dns : google_compute_address.edge_public.address
  })
}

resource "google_compute_instance" "edge" {
  name         = "${var.name}-edge"
  zone         = var.zone
  machine_type = var.edge_machine_type
  tags         = ["${var.name}-edge"]
  labels       = local.labels

  boot_disk {
    initialize_params {
      image = "debian-cloud/debian-12"
      size  = 30
      type  = "pd-balanced"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.main.id
    network_ip = google_compute_address.edge_internal.address

    access_config {
      nat_ip = google_compute_address.edge_public.address
    }
  }

  service_account {
    email  = google_service_account.edge.email
    scopes = ["cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot = true
  }

  metadata = {
    enable-oslogin  = "TRUE"
    mediamtx-config = file("${path.module}/../../mediamtx/mediamtx.yml")
  }

  metadata_startup_script = local.edge_startup

  depends_on = [
    google_secret_manager_secret_version.app,
    google_secret_manager_secret_iam_member.edge,
    google_artifact_registry_repository_iam_member.edge_pull,
  ]
}
