locals {
  prod = var.profile == "produksi"

  labels = {
    app     = "meal-qc"
    profile = var.profile
  }

  apis = [
    "run.googleapis.com",
    "sqladmin.googleapis.com",
    "redis.googleapis.com",
    "compute.googleapis.com",
    "servicenetworking.googleapis.com",
    "secretmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "iap.googleapis.com",
    "monitoring.googleapis.com",
    "logging.googleapis.com",
    "billingbudgets.googleapis.com",
    "bigquery.googleapis.com",
    "networkmanagement.googleapis.com",
    "storage.googleapis.com",
  ]

  registry = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
  api_img  = var.api_image != "" ? var.api_image : "${local.registry}/api:${var.image_tag}"
  fe_pref  = var.frontend_image_prefix != "" ? var.frontend_image_prefix : "${local.registry}/frontend"

  # Valkey: produksi = Memorystore; hemat = container di VM edge (IP internal tetap).
  valkey_host = local.prod ? google_redis_instance.cache[0].host : google_compute_address.edge_internal.address
  valkey_port = local.prod ? tostring(google_redis_instance.cache[0].port) : "6379"
}

resource "google_project_service" "apis" {
  for_each           = toset(local.apis)
  service            = each.value
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "images" {
  repository_id = "${var.name}-images"
  location      = var.region
  format        = "DOCKER"
  description   = "Image API, worker, dan 7 PWA Meal QC"
  labels        = local.labels

  depends_on = [google_project_service.apis]
}
