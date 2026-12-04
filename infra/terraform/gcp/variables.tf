variable "project_id" {
  description = "ID project GCP."
  type        = string
}

variable "region" {
  description = "Region utama. Jakarta supaya data siswa/sekolah tetap di Indonesia (UU PDP)."
  type        = string
  default     = "asia-southeast2"
}

variable "zone" {
  description = "Zona untuk VM edge (MediaMTX + worker)."
  type        = string
  default     = "asia-southeast2-a"
}

variable "name" {
  description = "Prefix nama semua resource."
  type        = string
  default     = "mealqc"
}

variable "profile" {
  description = <<-EOT
    hemat = demo/lomba: Cloud SQL shared-core, Valkey di VM edge, API boleh 0 instance.
    produksi = Cloud SQL dedicated 1 vCPU/3,75 GB, Memorystore, API minimal 1 instance.
  EOT
  type        = string
  default     = "hemat"

  validation {
    condition     = contains(["hemat", "produksi"], var.profile)
    error_message = "profile harus hemat atau produksi."
  }
}

# --- Image container (Artifact Registry). Tag diisi setelah build pertama. ---
variable "api_image" {
  description = "Image API + worker, dibangun dari Dockerfile di root repo."
  type        = string
  default     = ""
}

variable "frontend_image_prefix" {
  description = "Prefix image frontend; tiap app = <prefix>-<app>:<tag> dari frontend/cloudrun/Dockerfile."
  type        = string
  default     = ""
}

variable "image_tag" {
  type    = string
  default = "latest"
}

variable "frontend_apps" {
  description = "7 PWA yang dilayani nginx di Cloud Run."
  type        = list(string)
  default     = ["owner", "dapur", "sekolah", "sopir", "public", "admin", "medis"]
}

# --- Model AI lewat gateway kompatibel-OpenAI (ADR-0010). Default: Gemini API. ---
variable "llm_base_url" {
  type    = string
  default = "https://generativelanguage.googleapis.com/v1beta/openai/"
}

variable "llm_api_key" {
  description = "Kunci OpenRouter (sk-or-v1-...). Disimpan di Secret Manager, tidak di image. Dipakai registry provider api_key_env=OPENROUTER_KEY (cadangan vision deepseek)."
  type        = string
  sensitive   = true
}

variable "google_api_key" {
  description = "Kunci Gemini API (Google AI Studio, AIza...). Disimpan di Secret Manager, tidak di image. Dipakai registry provider api_key_env=GOOGLE_API_KEY (utama vision gemini-flash-lite-latest)."
  type        = string
  sensitive   = true
  default     = ""
}

variable "models" {
  description = "Nama model per kemampuan. Ubah di sini, bukan di kode."
  type        = map(string)
  default = {
    CHAT_MODEL             = "gemini-2.5-flash"
    CHAT_MODEL_COMPLEX     = "gemini-2.5-pro"
    VISION_MODEL           = "gemini-2.5-flash"
    STT_MODEL              = "gemini-2.5-flash"
    EMBED_MODEL            = "gemini-embedding-001"
    TTS_MODEL              = "gemini-2.5-flash-preview-tts"
    ROUTER_MODEL           = "gemini-2.5-flash-lite"
    IMAGE_MODEL            = "gemini-2.5-flash"
    VIDEO_MODEL            = "gemini-2.5-flash"
    RERANK_MODEL           = "gemini-2.5-flash-lite"
    ROUTER_SIMPLE_MODEL    = "gemini-2.5-flash-lite"
    NUTRITION_VISION_MODEL = "gemini-2.5-flash"
    GOOGLE_TTS_MODEL       = "gemini-2.5-flash-preview-tts"
  }
}

variable "cors_origins" {
  description = "Origin frontend tambahan (domain sendiri). URL *.run.app ditambahkan otomatis."
  type        = list(string)
  default     = []
}

# --- VM edge (CCTV + worker) ---
variable "edge_machine_type" {
  description = "YOLOv8n CPU + ARQ worker + MediaMTX. e2-standard-2 cukup untuk 1-2 kamera."
  type        = string
  default     = "e2-standard-2"
}

variable "camera_source_cidrs" {
  description = "IP publik kamera/NVR dapur yang boleh push RTSP ke MediaMTX. Kosong = port RTSP tertutup."
  type        = list(string)
  default     = []
}

variable "viewer_source_cidrs" {
  description = "IP yang boleh membuka HLS/WebRTC kamera (port 8888/8889). Kosong = tertutup."
  type        = list(string)
  default     = []
}

variable "ssh_source_cidrs" {
  description = "Akses SSH ke VM. Default hanya lewat IAP (35.235.240.0/20)."
  type        = list(string)
  default     = ["35.235.240.0/20"]
}

# --- Celah G6/G7/G9 (diagram §13.2) ---
variable "edge_dns" {
  description = "DNS publik VM edge (atau IP) untuk MTX_HLS_URL / MTX_WHIP_URL. Kosong = pakai IP publik edge. Diisi dari output edge_public_ip setelah apply."
  type        = string
  default     = ""
}

variable "s3_endpoint_url" {
  description = "Endpoint S3 eksternal (opsional, gate G9). Kosong = S3 nonaktif, file masuk GCS via FUSE."
  type        = string
  default     = ""
}

variable "s3_region" {
  description = "Region object storage apabila S3 eksternal dipakai."
  type        = string
  default     = "us-east-1"
}

variable "s3_bucket_frames" {
  description = "Bucket frame snapshot untuk S3."
  type        = string
  default     = "stream"
}

variable "s3_bucket_photos" {
  description = "Bucket foto QC untuk S3."
  type        = string
  default     = "stream"
}

variable "s3_bucket_videos" {
  description = "Bucket video untuk S3."
  type        = string
  default     = "stream"
}

variable "s3_bucket_audios" {
  description = "Bucket audio untuk S3."
  type        = string
  default     = "stream"
}

variable "s3_bucket_invoices" {
  description = "Bucket invoice/nota untuk S3."
  type        = string
  default     = "stream"
}

variable "s3_access_key" {
  description = "Access key S3 eksternal (MinIO di VPS mabaryx). Kosong = tidak dikirim."
  type        = string
  sensitive   = true
  default     = ""
}

variable "s3_secret_key" {
  description = "Secret key S3 eksternal (MinIO di VPS mabaryx). Kosong = tidak dikirim."
  type        = string
  sensitive   = true
  default     = ""
}

variable "mtx_public_base" {
  description = "URL publik MediaMTX (Funnel) untuk MTX_HLS_URL + MTX_WHIP_URL, mis. https://v73169.tail3689cd.ts.net/mtx. Kosong = pakai http://<edge>:8888 internal VPC."
  type        = string
  default     = ""
}

# --- Retensi media (hari) ---
variable "retention_days" {
  type = object({
    qc_photo  = number
    live      = number
    recording = number
  })
  default = {
    qc_photo  = 30 # flow PDF: foto QC disimpan 30 hari lalu dihapus
    live      = 30 # LIVE_RETENTION_DAYS
    recording = 7
  }
}

# --- Opsional ---
variable "billing_account_id" {
  description = "Bila diisi, dibuat budget alert bulanan."
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  type    = number
  default = 300
}

variable "alert_email" {
  description = "Email notifikasi uptime check API. Kosong = tanpa notifikasi."
  type        = string
  default     = ""
}

# --- API runtime (lihat config.example.env untuk knob lain) ---
variable "api_port" {
  description = "Port listen aplikasi di Cloud Run (container_port + env API_PORT)."
  type        = number
  default     = 8000
}
variable "max_upload_mb" {
  description = "Batas unggah foto (dipakai MAX_UPLOAD_MB di clinic api)."
  type        = number
  default     = 8
}
variable "max_audio_seconds" {
  description = "Batas durasi voice note (detik)."
  type        = number
  default     = 120
}
