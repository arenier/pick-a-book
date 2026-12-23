variable "project_id" {
  description = "GCP project ID the pool belongs to."
  type        = string
}

variable "repository_id" {
  description = "Numeric id of the only GitHub repository whose tokens are accepted (`gh api repos/<owner>/<name> --jq .id`). The id outlives a rename, and is never given to another repository."
  type        = string

  validation {
    condition     = can(regex("^[0-9]+$", var.repository_id))
    error_message = "repository_id is the numeric id of the repository, not its name."
  }
}

variable "pool_id" {
  description = "Workload identity pool ID. Google keeps a deleted pool's id for 30 days: change it to recreate one sooner."
  type        = string
  default     = "github"
}
