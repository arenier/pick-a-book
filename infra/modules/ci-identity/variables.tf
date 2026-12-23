variable "project_id" {
  description = "GCP project ID the identity belongs to and acts on."
  type        = string
}

variable "region" {
  description = "Region of the Cloud Run resources and image repositories granted below. Only needed with one of them."
  type        = string
  default     = null
}

variable "account_id" {
  description = "Service account ID (the local part of its email)."
  type        = string
}

variable "display_name" {
  description = "Human-readable service account name."
  type        = string
}

variable "pool_name" {
  description = "Full resource name of the workload identity pool, from the github-oidc module."
  type        = string
}

variable "github_environment" {
  description = "The one GitHub environment whose jobs may impersonate this identity."
  type        = string
}

variable "project_roles" {
  description = "Project-wide roles, keyed by a static name. The project is shared with other services: prefer a grant on one resource whenever the role allows it. `only_buckets_named` keeps a storage role to the buckets whose name starts with it."
  type = map(object({
    role               = string
    only_buckets_named = optional(string)
  }))
  default = {}

  validation {
    condition = alltrue([
      for grant in values(var.project_roles) : !contains([
        "roles/owner",
        "roles/editor",
        "roles/iam.securityAdmin",
        "roles/iam.serviceAccountAdmin",
        "roles/iam.serviceAccountKeyAdmin",
        "roles/iam.serviceAccountTokenCreator",
        "roles/iam.serviceAccountUser",
        "roles/iam.workloadIdentityPoolAdmin",
        "roles/resourcemanager.projectIamAdmin",
      ], grant.role)
    ])
    error_message = "A CI identity must not hold, project-wide, a role that lets it take another identity's rights or grant itself more."
  }

  validation {
    condition = alltrue([
      for grant in values(var.project_roles) : grant.only_buckets_named != null if startswith(grant.role, "roles/storage.") && !strcontains(lower(grant.role), "viewer")
    ])
    error_message = "A project-wide role that writes to storage needs only_buckets_named: the project also holds the Terraform state."
  }
}

variable "bucket_grants" {
  description = "Object roles on one bucket, keyed by a static name. `prefixes` keeps the grant to the objects whose name starts with one of them; empty means the whole bucket."
  type = map(object({
    bucket   = string
    role     = string
    prefixes = optional(list(string), [])
  }))
  default = {}

  validation {
    condition = alltrue([
      for grant in values(var.bucket_grants) : contains(["roles/storage.objectViewer", "roles/storage.objectUser", "roles/storage.legacyBucketReader"], grant.role)
    ])
    error_message = "bucket_grants only accepts roles/storage.objectViewer, roles/storage.objectUser or roles/storage.legacyBucketReader (read the bucket itself): the others can change IAM policies."
  }
}

variable "act_as" {
  description = "Service account IDs (local parts) this identity may attach to what it deploys (roles/iam.serviceAccountUser)."
  type        = list(string)
  default     = []
}

variable "read_secrets" {
  description = "Secret Manager secret IDs whose value this identity may read."
  type        = list(string)
  default     = []
}

variable "deploy_services" {
  description = "Cloud Run services this identity may deploy to (roles/run.developer)."
  type        = list(string)
  default     = []
}

variable "deploy_jobs" {
  description = "Cloud Run jobs this identity may deploy to (roles/run.developer)."
  type        = list(string)
  default     = []
}

variable "push_repositories" {
  description = "Artifact Registry repositories this identity may push images to."
  type        = list(string)
  default     = []
}
