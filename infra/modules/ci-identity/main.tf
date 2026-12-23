# One identity of the deployment workflow (ADR 0015): a service account that only one GitHub
# environment may impersonate, and the exact grants its caller lists. No key is ever created for it.

resource "google_service_account" "this" {
  project      = var.project_id
  account_id   = var.account_id
  display_name = var.display_name
}

resource "google_service_account_iam_member" "github" {
  service_account_id = google_service_account.this.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${var.pool_name}/attribute.environment/${var.github_environment}"
}

locals {
  member = "serviceAccount:${google_service_account.this.email}"
}

resource "google_project_iam_member" "role" {
  for_each = var.project_roles

  project = var.project_id
  role    = each.value.role
  member  = local.member

  # Creating a bucket is checked against the project, so the first two terms let it through.
  dynamic "condition" {
    for_each = each.value.only_buckets_named == null ? [] : [each.value.only_buckets_named]
    content {
      title      = "only_buckets_of_this_app"
      expression = "(resource.type != \"storage.googleapis.com/Bucket\" && resource.type != \"storage.googleapis.com/Object\") || resource.name.startsWith(\"projects/_/buckets/${condition.value}\")"
    }
  }
}

resource "google_storage_bucket_iam_member" "objects" {
  for_each = var.bucket_grants

  bucket = each.value.bucket
  role   = each.value.role
  member = local.member

  # Listing is checked against the bucket, never against an object: the first term keeps it.
  dynamic "condition" {
    for_each = length(each.value.prefixes) == 0 ? [] : [each.value.prefixes]
    content {
      title = "only_these_prefixes"
      expression = join(" || ", concat(
        ["resource.type != \"storage.googleapis.com/Object\""],
        [for prefix in condition.value : "resource.name.startsWith(\"projects/_/buckets/${each.value.bucket}/objects/${prefix}\")"],
      ))
    }
  }
}

resource "google_service_account_iam_member" "act_as" {
  for_each = toset(var.act_as)

  service_account_id = "projects/${var.project_id}/serviceAccounts/${each.value}@${var.project_id}.iam.gserviceaccount.com"
  role               = "roles/iam.serviceAccountUser"
  member             = local.member
}

resource "google_secret_manager_secret_iam_member" "read" {
  for_each = toset(var.read_secrets)

  project   = var.project_id
  secret_id = each.value
  role      = "roles/secretmanager.secretAccessor"
  member    = local.member
}

resource "google_cloud_run_v2_service_iam_member" "deploy" {
  for_each = toset(var.deploy_services)

  project  = var.project_id
  location = var.region
  name     = each.value
  role     = "roles/run.developer"
  member   = local.member
}

resource "google_cloud_run_v2_job_iam_member" "deploy" {
  for_each = toset(var.deploy_jobs)

  project  = var.project_id
  location = var.region
  name     = each.value
  role     = "roles/run.developer"
  member   = local.member
}

resource "google_artifact_registry_repository_iam_member" "push" {
  for_each = toset(var.push_repositories)

  project    = var.project_id
  location   = var.region
  repository = each.value
  role       = "roles/artifactregistry.writer"
  member     = local.member
}
