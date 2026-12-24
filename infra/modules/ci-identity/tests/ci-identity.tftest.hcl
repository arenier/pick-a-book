mock_provider "google" {}

variables {
  project_id         = "pick-a-book-test"
  account_id         = "pick-a-book-ci-test"
  display_name       = "pick-a-book CI, under test"
  pool_name          = "projects/1/locations/global/workloadIdentityPools/github"
  github_environment = "prod-test"
}

run "is_impersonated_from_its_own_github_environment_only" {
  command = plan

  assert {
    condition     = google_service_account_iam_member.github.member == "principalSet://iam.googleapis.com/projects/1/locations/global/workloadIdentityPools/github/attribute.environment/prod-test"
    error_message = "The binding must name one environment: bound to the whole pool, the deployment job could take the identity that applies Terraform"
  }

  assert {
    condition     = google_service_account_iam_member.github.role == "roles/iam.workloadIdentityUser"
    error_message = "Federation needs workloadIdentityUser on the service account, nothing wider"
  }
}

run "holds_nothing_unless_told" {
  command = plan

  assert {
    condition = (
      length(google_project_iam_member.role) + length(google_storage_bucket_iam_member.objects) +
      length(google_service_account_iam_member.act_as) + length(google_secret_manager_secret_iam_member.read) +
      length(google_cloud_run_v2_service_iam_member.deploy) + length(google_cloud_run_v2_job_iam_member.deploy) +
      length(google_artifact_registry_repository_iam_member.push)
    ) == 0
    error_message = "Least privilege: every grant of a CI identity is written by its caller, none is implied"
  }
}

run "refuses_a_role_that_could_hand_itself_more" {
  command = plan

  variables {
    project_roles = { all = { role = "roles/owner" } }
  }

  expect_failures = [var.project_roles]
}

run "refuses_to_administer_service_accounts" {
  command = plan

  variables {
    project_roles = { accounts = { role = "roles/iam.serviceAccountAdmin" } }
  }

  expect_failures = [var.project_roles]
}

run "keeps_project_wide_storage_to_the_buckets_of_one_prefix" {
  command = plan

  variables {
    project_roles = {
      storage = { role = "roles/storage.admin", only_buckets_named = "pick-a-book-test-" }
    }
  }

  assert {
    condition     = google_project_iam_member.role["storage"].condition[0].expression == "!resource.type.startsWith(\"storage.googleapis.com/\") || resource.name.startsWith(\"projects/_/buckets/pick-a-book-test-\")"
    error_message = "The project is shared, and the state bucket lives in it: storage.admin without this condition reaches both. Every storage type is covered, managed folders included: through one of them, an identity could grant itself the objects of any bucket"
  }
}

run "refuses_storage_admin_on_every_bucket" {
  command = plan

  variables {
    project_roles = { storage = { role = "roles/storage.admin" } }
  }

  expect_failures = [var.project_roles]
}

run "keeps_a_bucket_grant_to_its_prefixes" {
  command = plan

  variables {
    bucket_grants = {
      state = { bucket = "state-test", role = "roles/storage.objectViewer", prefixes = ["prod/", "plans/"] }
    }
  }

  assert {
    condition     = google_storage_bucket_iam_member.objects["state"].condition[0].expression == "resource.type == \"storage.googleapis.com/Bucket\" || resource.name.startsWith(\"projects/_/buckets/state-test/objects/prod/\") || resource.name.startsWith(\"projects/_/buckets/state-test/objects/plans/\")"
    error_message = "Objects outside the prefixes must stay unreadable. Listing is checked against the bucket itself, and Terraform's gcs backend lists at init: hence the first term"
  }
}

run "grants_a_whole_bucket_without_a_condition" {
  command = plan

  variables {
    bucket_grants = {
      web = { bucket = "web-test", role = "roles/storage.objectUser" }
    }
  }

  assert {
    condition     = length(google_storage_bucket_iam_member.objects["web"].condition) == 0
    error_message = "No prefix given means the whole bucket: an empty condition would be refused by IAM"
  }
}

run "deploys_only_the_named_service_and_job" {
  command = plan

  variables {
    region            = "europe-west1"
    deploy_services   = ["api-test"]
    deploy_jobs       = ["job-test"]
    push_repositories = ["images-test"]
    act_as            = ["runtime-test"]
    read_secrets      = ["SECRET_TEST"]
  }

  assert {
    condition     = google_cloud_run_v2_service_iam_member.deploy["api-test"].role == "roles/run.developer" && google_cloud_run_v2_job_iam_member.deploy["job-test"].role == "roles/run.developer"
    error_message = "run.developer changes a service without being able to open it to the public — and on these resources only, never on the project other services share"
  }

  assert {
    condition     = google_artifact_registry_repository_iam_member.push["images-test"].role == "roles/artifactregistry.writer"
    error_message = "Pushing an image takes writer on the one repository"
  }

  assert {
    condition     = google_service_account_iam_member.act_as["runtime-test"].service_account_id == "projects/pick-a-book-test/serviceAccounts/runtime-test@pick-a-book-test.iam.gserviceaccount.com"
    error_message = "Acting as an account is granted account by account: project-wide, it would reach the default compute account, which is an editor of the project"
  }

  assert {
    condition     = google_secret_manager_secret_iam_member.read["SECRET_TEST"].role == "roles/secretmanager.secretAccessor"
    error_message = "A secret is read, one by one, never administered"
  }
}
