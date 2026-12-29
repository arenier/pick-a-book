variable "project_id" {
  description = "GCP project ID. The project itself pre-exists — this module never creates or modifies it."
  type        = string
}

variable "apis" {
  description = "APIs to enable on the project. Defaults cover Cloud Run, Artifact Registry, Cloud Build, Secret Manager, GCS, IAM and Resource Manager — the services the rest of infra/ provisions in, plus Cloud Build for the reproducible image build (yarn deploy:api), and Cloud Scheduler + Monitoring for the weekly backup job and its freshness alert (issue #22), Google Books for the summaries the BnF has not (specs/004-bibliographic-enrichment), and Gemini, which reads the shelf photos: its key lives in this project, not in one AI Studio made, so that it cannot vanish with it."
  type        = list(string)
  default = [
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "secretmanager.googleapis.com",
    "storage.googleapis.com",
    "iam.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "cloudscheduler.googleapis.com",
    "monitoring.googleapis.com",
    "books.googleapis.com",
    "generativelanguage.googleapis.com",
  ]
}
