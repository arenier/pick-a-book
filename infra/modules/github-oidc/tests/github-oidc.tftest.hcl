mock_provider "google" {}

variables {
  project_id    = "pick-a-book-test"
  repository_id = "123456789"
}

run "trusts_one_repository_by_its_immutable_id" {
  command = plan

  assert {
    condition     = strcontains(google_iam_workload_identity_pool_provider.this.attribute_condition, "assertion.repository_id == \"123456789\"")
    error_message = "GitHub's issuer signs tokens for every repository on GitHub: without this condition, any of them could ask for our identities. The id, not the name: a renamed or deleted repository frees its name for someone else"
  }
}

run "trusts_main_only" {
  command = plan

  assert {
    condition     = strcontains(google_iam_workload_identity_pool_provider.this.attribute_condition, "assertion.ref == \"refs/heads/main\"")
    error_message = "A branch of the repository gets OIDC tokens too: Google itself must refuse them, since the workflow file of a branch can say anything"
  }
}

run "trusts_a_run_started_by_hand_only" {
  command = plan

  assert {
    condition     = strcontains(google_iam_workload_identity_pool_provider.this.attribute_condition, "assertion.event_name == \"workflow_dispatch\"")
    error_message = "ADR 0015: prod is only ever touched by a run a person started — never by a push, a schedule or a pull request"
  }
}

run "joins_its_conditions_with_and" {
  command = plan

  assert {
    condition     = !strcontains(google_iam_workload_identity_pool_provider.this.attribute_condition, "||") && length(split(" && ", google_iam_workload_identity_pool_provider.this.attribute_condition)) == 3
    error_message = "The three conditions must all hold: an `||` would let a token that meets only one of them through"
  }
}

run "exposes_the_github_environment_to_iam" {
  command = plan

  assert {
    condition     = google_iam_workload_identity_pool_provider.this.attribute_mapping["attribute.environment"] == "assertion.environment"
    error_message = "Each identity is bound to one GitHub environment through this attribute. A run outside any environment carries no such claim, so its token is refused"
  }
}

run "reads_tokens_from_github_actions" {
  command = plan

  assert {
    condition     = google_iam_workload_identity_pool_provider.this.oidc[0].issuer_uri == "https://token.actions.githubusercontent.com"
    error_message = "Only GitHub Actions' own issuer may be trusted"
  }
}

run "refuses_a_repository_name_in_place_of_its_id" {
  command = plan

  variables {
    repository_id = "arenier/pick-a-book"
  }

  expect_failures = [var.repository_id]
}
