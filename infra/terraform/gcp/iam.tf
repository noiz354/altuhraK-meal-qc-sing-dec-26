# Satu service account per beban kerja, hak minimum.
resource "google_service_account" "api" {
  account_id   = "${var.name}-api"
  display_name = "Meal QC API (Cloud Run)"
}

resource "google_service_account" "web" {
  account_id   = "${var.name}-web"
  display_name = "Meal QC frontend nginx (Cloud Run)"
}

resource "google_service_account" "edge" {
  account_id   = "${var.name}-edge"
  display_name = "Meal QC VM edge (MediaMTX, CCTV, worker ARQ)"
}

# API + VM edge membaca secret aplikasi.
resource "google_secret_manager_secret_iam_member" "api" {
  for_each  = google_secret_manager_secret.app
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.api.email}"
}

resource "google_secret_manager_secret_iam_member" "edge" {
  for_each  = google_secret_manager_secret.app
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.edge.email}"
}

# Bucket media: API dan VM edge menulis; tidak ada akses publik.
resource "google_storage_bucket_iam_member" "media_api" {
  bucket = google_storage_bucket.media.name
  role   = "roles/storage.objectUser"
  member = "serviceAccount:${google_service_account.api.email}"
}

resource "google_storage_bucket_iam_member" "media_edge" {
  bucket = google_storage_bucket.media.name
  role   = "roles/storage.objectUser"
  member = "serviceAccount:${google_service_account.edge.email}"
}

# VM edge menarik image dari Artifact Registry + kirim log/metrik.
resource "google_artifact_registry_repository_iam_member" "edge_pull" {
  location   = google_artifact_registry_repository.images.location
  repository = google_artifact_registry_repository.images.name
  role       = "roles/artifactregistry.reader"
  member     = "serviceAccount:${google_service_account.edge.email}"
}

resource "google_project_iam_member" "edge_obs" {
  for_each = toset(["roles/logging.logWriter", "roles/monitoring.metricWriter"])
  project  = var.project_id
  role     = each.value
  member   = "serviceAccount:${google_service_account.edge.email}"
}
