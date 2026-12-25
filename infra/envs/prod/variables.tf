variable "project_id" {
  description = "GCP project ID. Non-secret, committed in prod.auto.tfvars."
  type        = string
}

variable "region" {
  description = "Single region for every resource in this environment. Non-secret, committed in prod.auto.tfvars."
  type        = string
}

variable "neon_org_id" {
  description = "Neon organization ID the Postgres project belongs to. Non-secret (an identifier, not a credential), committed in prod.auto.tfvars."
  type        = string
}

variable "alert_email" {
  description = "Where the backup freshness alert is sent. Personal data in a public repository: never in prod.auto.tfvars — export TF_VAR_alert_email before plan/apply."
  type        = string
}

variable "backup_generations" {
  description = "Snapshots the backup job keeps after each successful run (issue #22): 8 weekly snapshots, about two months."
  type        = number
  default     = 8
}

variable "daily_upload_limit" {
  description = "Photos the API accepts per day, analysed or not, counted from midnight in Paris (specs/002-upload-history, FR-017) — what bounds the storage while the API is open to anyone. Passed to the API as DAILY_UPLOAD_LIMIT. The default and the validation mirror apps/api/src/config/daily-upload-limit.ts, and the two are kept in step by hand. To change the cap, set daily_upload_limit in prod.auto.tfvars."
  type        = number
  default     = 100

  validation {
    condition     = var.daily_upload_limit >= 1 && floor(var.daily_upload_limit) == var.daily_upload_limit
    error_message = "daily_upload_limit must be a positive integer: the API refuses anything else at boot, and a plan that passed would only fail once deployed."
  }
}

variable "daily_scan_limit" {
  description = "Analyses the API allows per day, uploads and re-scans together, counted from midnight in Paris (specs/002-upload-history, FR-015) — what bounds the VLM bill while the history is open to anyone. Passed to the API as DAILY_SCAN_LIMIT. The default and the validation mirror apps/api/src/config/environment.ts, and the two are kept in step by hand. To change the cap, set daily_scan_limit in prod.auto.tfvars."
  type        = number
  default     = 50

  validation {
    condition     = var.daily_scan_limit >= 1 && floor(var.daily_scan_limit) == var.daily_scan_limit
    error_message = "daily_scan_limit must be a positive integer: the API refuses anything else at boot, and a plan that passed would only fail once deployed."
  }
}

variable "google_books_key_has_value" {
  description = "Whether the GOOGLE_BOOKS_API_KEY secret holds a value (infra/README.md). False until then: Cloud Run refuses a revision that references an empty secret, and the API does without Google Books. Set it to true in prod.auto.tfvars once the value is added."
  type        = bool
  default     = false
}

variable "web_site_id" {
  description = "Name of the Firebase Hosting site, hence the address of the app: https://<web_site_id>.web.app (ADR 0016). Unique across all of Firebase Hosting."
  type        = string
}
