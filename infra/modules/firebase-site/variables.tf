variable "project_id" {
  description = "GCP project the site belongs to. Firebase must already be in it (envs/prod-identities)."
  type        = string
}

variable "site_id" {
  description = "Name of the site, and of its address: https://<site_id>.web.app. Unique across all of Firebase Hosting."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$", var.site_id))
    error_message = "site_id is a domain label: lowercase letters, digits and hyphens, 63 at most, with no hyphen at either end."
  }
}
