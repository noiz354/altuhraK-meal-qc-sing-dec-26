# VPC privat: Cloud SQL + Memorystore hanya IP internal. Cloud Run masuk lewat
# Direct VPC egress (tanpa Serverless VPC connector), VM edge di subnet yang sama.
resource "google_compute_network" "vpc" {
  name                    = "${var.name}-vpc"
  auto_create_subnetworks = false

  depends_on = [google_project_service.apis]
}

resource "google_compute_subnetwork" "main" {
  name                     = "${var.name}-${var.region}"
  region                   = var.region
  network                  = google_compute_network.vpc.id
  ip_cidr_range            = "10.20.0.0/20"
  private_ip_google_access = true
}

# Private Services Access untuk Cloud SQL + Memorystore.
resource "google_compute_global_address" "psa" {
  name          = "${var.name}-psa"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 20
  network       = google_compute_network.vpc.id
}

resource "google_service_networking_connection" "psa" {
  network                 = google_compute_network.vpc.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.psa.name]
}

# Firewall: Cloud Run (subnet) -> Valkey di VM edge (profil hemat), SSH lewat IAP,
# RTSP dari kamera dapur, HLS hanya dari subnet (dibaca API, bukan publik langsung).
resource "google_compute_firewall" "internal" {
  name          = "${var.name}-internal"
  network       = google_compute_network.vpc.id
  source_ranges = [google_compute_subnetwork.main.ip_cidr_range]
  target_tags   = ["${var.name}-edge"]

  allow {
    protocol = "tcp"
    ports    = ["6379", "8554", "8888", "8889"]
  }
}

resource "google_compute_firewall" "ssh" {
  name          = "${var.name}-ssh-iap"
  network       = google_compute_network.vpc.id
  source_ranges = var.ssh_source_cidrs
  target_tags   = ["${var.name}-edge"]

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}

resource "google_compute_firewall" "rtsp" {
  count         = length(var.camera_source_cidrs) > 0 ? 1 : 0
  name          = "${var.name}-rtsp-kamera"
  network       = google_compute_network.vpc.id
  source_ranges = var.camera_source_cidrs
  target_tags   = ["${var.name}-edge"]

  allow {
    protocol = "tcp"
    ports    = ["8554"]
  }
}

# HLS/WebRTC MediaMTX dibuka ke browser owner (CameraTile memakai cameras.hls_url langsung).
# Default tertutup. HANYA dibuka bila viewer_source_cidrs diisi:
# - hlsEncryption + webrtcEncryption = true (TLS 1.2+); sertifikat self-sign di
#   /etc/mediamtx/tls/ (lihat vm.tf template mediamtx-config).
# - authMethod internal: user "viewer" wajib password (dari Secret Manager).
#   Tanpa creds yang benar, HLS/WHEP ditolak 401 di MediaMTX.
# - Firewall rule di bawah membuka :8888/:8889 ke CIDR viewer_source_cidrs
#   dan TIDAK PERNAH membuka :9997 (MediaMTX API internal saja).
resource "google_compute_firewall" "viewer" {
  count         = length(var.viewer_source_cidrs) > 0 ? 1 : 0
  name          = "${var.name}-hls-viewer"
  network       = google_compute_network.vpc.id
  source_ranges = var.viewer_source_cidrs
  target_tags   = ["${var.name}-edge"]

  allow {
    protocol = "tcp"
    ports    = ["8888", "8889"]
  }
}

# MediaMTX API :9997 TIDAK PERNAH dibuka ke luar (internal only).
# Rule ini eksplisit: tidak ada google_compute_firewall untuk :9997.
