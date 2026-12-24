variable "project_id" {
  description = "GCP project ID — the same as envs/prod's."
  type        = string
}

variable "region" {
  description = "Region of the resources envs/prod runs."
  type        = string
}

variable "state_bucket" {
  description = "Bucket holding the Terraform states, managed by hand (infra/README.md)."
  type        = string
}

variable "github_repository_id" {
  description = "Numeric id of the GitHub repository whose workflow deploys."
  type        = string
}
