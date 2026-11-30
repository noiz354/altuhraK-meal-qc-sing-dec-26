output "api_url" {
  value = google_cloud_run_v2_service.api.uri
}

output "frontend_urls" {
  value = { for k, s in google_cloud_run_v2_service.web : k => s.uri }
}

output "registry" {
  description = "Tujuan docker push untuk image api, cctv-worker, frontend-<app>."
  value       = local.registry
}

output "media_bucket" {
  value = google_storage_bucket.media.name
}

output "edge_public_ip" {
  description = "Kamera/NVR push RTSP ke rtsp://<ip>:8554/<kamera> (bila camera_source_cidrs diisi)."
  value       = google_compute_address.edge_public.address
}

output "cloudsql_instance" {
  value = google_sql_database_instance.pg.connection_name
}

output "qc_api_key_secret" {
  description = "Ambil kunci API untuk frontend: gcloud secrets versions access latest --secret=<nilai ini>"
  value       = google_secret_manager_secret.app["QC_API_KEY"].secret_id
}
