# Who the deployment workflow is allowed to be on Google Cloud (ADR 0015). A root of its own, applied
# by hand and only by hand: the CI applies envs/prod, so identities declared there would let it
# rewrite its own rights.
#
# The names below are those envs/prod gives its resources: this root cannot read them, and is applied
# after envs/prod has created them. Firebase alone goes the other way, envs/prod needs it for its site:
# the order for a new project is in infra/README.md.

locals {
  runtime_accounts = ["pick-a-book-api", "pick-a-book-db-backup"]

  # The first three are what the exchange of a GitHub token for a Google one goes through.
  apis = [
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "sts.googleapis.com",
    "firebase.googleapis.com",
    "firebasehosting.googleapis.com",
  ]

  identities = {
    # Publishes images and the front. No access to the state.
    deploy = {
      github_environment = "prod-deploy"
      # Wider than publishing: it can also delete the site, whose name is then lost for good. Firebase
      # Hosting takes no custom role, and this is the narrowest predefined one that publishes.
      project_roles = {
        hosting = { role = "roles/firebasehosting.admin" }
      }
      read_secrets      = []
      act_as            = local.runtime_accounts
      deploy_services   = ["pick-a-book-api"]
      deploy_jobs       = ["pick-a-book-db-backup"]
      push_repositories = ["pick-a-book"]
      bucket_grants = {
        web        = { bucket = "${var.project_id}-web", role = "roles/storage.objectUser", prefixes = [] }
        web_bucket = { bucket = "${var.project_id}-web", role = "roles/storage.legacyBucketReader", prefixes = [] }
      }
    }

    # Reads the project and the state. It does read DATABASE_URL: the state holds it, and Terraform
    # refreshes the two secret versions it manages.
    plan = {
      github_environment = "prod-plan"
      project_roles = {
        services   = { role = "roles/serviceusage.serviceUsageViewer" }
        images     = { role = "roles/artifactregistry.reader" }
        run        = { role = "roles/run.viewer" }
        secrets    = { role = "roles/secretmanager.viewer" }
        accounts   = { role = "roles/iam.serviceAccountViewer" }
        buckets    = { role = "roles/storage.bucketViewer" }
        scheduler  = { role = "roles/cloudscheduler.viewer" }
        monitoring = { role = "roles/monitoring.viewer" }
        hosting    = { role = "roles/firebasehosting.viewer" }
        policies   = { role = "roles/iam.securityReviewer" }
      }
      read_secrets      = ["DATABASE_URL", "DATABASE_URL_DIRECT"]
      act_as            = []
      deploy_services   = []
      deploy_jobs       = []
      push_repositories = []
      bucket_grants = {
        state = { bucket = var.state_bucket, role = "roles/storage.objectViewer", prefixes = ["prod/"] }
        # The lock is an object next to the state; the plans are read back by the apply.
        lock_and_plans = { bucket = var.state_bucket, role = "roles/storage.objectUser", prefixes = ["prod/default.tflock", "plans/"] }
      }
    }

    # Writes what envs/prod manages. Left out on purpose, and so done by hand: changing or deleting a
    # service account, and running anything under a new one. Secrets are administered project-wide, so it
    # can read them all: today they are all this app's. Limit the role before the project holds others.
    apply = {
      github_environment = "prod-apply"
      project_roles = {
        services   = { role = "roles/serviceusage.serviceUsageAdmin" }
        images     = { role = "roles/artifactregistry.admin" }
        run        = { role = "roles/run.admin" }
        secrets    = { role = "roles/secretmanager.admin" }
        accounts   = { role = "roles/iam.serviceAccountCreator" }
        buckets    = { role = "roles/storage.admin", only_buckets_named = "${var.project_id}-" }
        scheduler  = { role = "roles/cloudscheduler.admin" }
        monitoring = { role = "roles/monitoring.editor" }
        hosting    = { role = "roles/firebasehosting.admin" }
      }
      read_secrets      = []
      act_as            = local.runtime_accounts
      deploy_services   = []
      deploy_jobs       = []
      push_repositories = []
      bucket_grants = {
        state = { bucket = var.state_bucket, role = "roles/storage.objectUser", prefixes = ["prod/"] }
        plans = { bucket = var.state_bucket, role = "roles/storage.objectViewer", prefixes = ["plans/"] }
      }
    }
  }
}

module "apis" {
  source = "../../modules/project"

  project_id = var.project_id
  apis       = local.apis
}

# Here rather than in envs/prod, although no identity depends on it: it cannot be undone, and takes rights
# over the whole project that the CI must not hold.
module "firebase_project" {
  source = "../../modules/firebase-project"

  project_id = var.project_id

  depends_on = [module.apis]
}

module "github_oidc" {
  source = "../../modules/github-oidc"

  project_id    = var.project_id
  repository_id = var.github_repository_id

  depends_on = [module.apis]
}

module "identity" {
  source   = "../../modules/ci-identity"
  for_each = local.identities

  project_id         = var.project_id
  region             = var.region
  account_id         = "pick-a-book-ci-${each.key}"
  display_name       = "pick-a-book CI — ${each.key}"
  pool_name          = module.github_oidc.pool_name
  github_environment = each.value.github_environment
  project_roles      = each.value.project_roles
  bucket_grants      = each.value.bucket_grants
  act_as             = each.value.act_as
  read_secrets       = each.value.read_secrets
  deploy_services    = each.value.deploy_services
  deploy_jobs        = each.value.deploy_jobs
  push_repositories  = each.value.push_repositories
}
