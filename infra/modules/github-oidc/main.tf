# How GitHub Actions proves who it is to Google Cloud without a key (ADR 0015): GitHub signs a
# short-lived token for each job, and this provider accepts it — or not — before any service
# account comes into play. What an accepted token may then do is the ci-identity module's.

resource "google_iam_workload_identity_pool" "this" {
  project                   = var.project_id
  workload_identity_pool_id = var.pool_id
  display_name              = "GitHub Actions"
  description               = "Tokens of the pick-a-book deployment workflow (ADR 0015)"
}

resource "google_iam_workload_identity_pool_provider" "this" {
  # checkov:skip=CKV_GCP_125: It only accepts `assertion.sub == "<one value>"`, and the subject names the environment: three identities, three subjects. The condition below pins the repository by its immutable id, main and a run started by hand; each identity is then bound to its environment.
  project                            = var.project_id
  workload_identity_pool_id          = google_iam_workload_identity_pool.this.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-actions"
  display_name                       = "GitHub Actions"

  # A job outside any GitHub environment has no `environment` claim: the mapping fails, and Google
  # refuses its token.
  attribute_mapping = {
    "google.subject"        = "assertion.sub"
    "attribute.environment" = "assertion.environment"
  }

  attribute_condition = join(" && ", [
    "assertion.repository_id == \"${var.repository_id}\"",
    "assertion.ref == \"refs/heads/main\"",
    "assertion.event_name == \"workflow_dispatch\"",
  ])

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}
