terraform {
  required_version = ">= 1.6"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # State lokal untuk percobaan. Untuk tim, simpan di bucket GCS:
  # backend "gcs" { bucket = "<project>-tfstate" prefix = "meal-qc" }
  # Kunci state di sini minimal (bucket terenkripsi, akses terbatas IAM tfstate).
}

provider "google" {
  project = var.project_id
  region  = var.region
}
