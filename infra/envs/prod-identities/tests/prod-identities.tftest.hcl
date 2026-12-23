# What only the assembly can get wrong: which identity holds what (ADR 0015).
mock_provider "google" {}

variables {
  project_id           = "pick-a-book-test"
  region               = "europe-west1"
  github_repository_id = "123456789"
  state_bucket         = "state-test"
}

run "each_identity_answers_to_its_own_environment" {
  command = plan

  assert {
    condition     = { for name, identity in local.identities : name => identity.github_environment } == { deploy = "prod-deploy", plan = "prod-plan", apply = "prod-apply" }
    error_message = "Three identities, three GitHub environments: two sharing one would share their rights"
  }
}

run "the_deployment_never_reads_the_state" {
  command = plan

  assert {
    condition     = alltrue([for grant in values(local.identities.deploy.bucket_grants) : grant.bucket != var.state_bucket])
    error_message = "The state holds DATABASE_URL in clear: publishing an image must not open it"
  }

  assert {
    condition     = local.identities.deploy.project_roles == {} && local.identities.deploy.read_secrets == []
    error_message = "The deployment holds no project-wide role (the project is shared) and reads no secret"
  }
}

run "the_deployment_can_look_at_the_bucket_it_syncs" {
  command = plan

  assert {
    condition     = toset([for grant in values(local.identities.deploy.bucket_grants) : "${grant.role} ${grant.bucket}"]) == toset(["roles/storage.objectUser pick-a-book-test-web", "roles/storage.legacyBucketReader pick-a-book-test-web"])
    error_message = "`gcloud storage rsync` to the root of a bucket first reads the bucket itself (storage.buckets.get), which objectUser does not allow: the front would fail to publish, after the API went live"
  }
}

run "the_plan_writes_nothing_but_its_lock_and_its_plans" {
  command = plan

  assert {
    condition = toset(flatten([
      for grant in values(local.identities.plan.bucket_grants) : grant.prefixes if grant.role != "roles/storage.objectViewer"
    ])) == toset(["prod/default.tflock", "plans/"])
    error_message = "A plan takes the state's lock and leaves its file under plans/: it must not be able to write the state itself"
  }

  assert {
    condition     = alltrue([for grant in values(local.identities.plan.project_roles) : can(regex("([vV]iewer|[rR]eader|securityReviewer)$", grant.role))])
    error_message = "The plan identity only ever reads the project"
  }
}

run "the_apply_cannot_replace_the_plan_that_was_read" {
  command = plan

  assert {
    condition = alltrue([
      for grant in values(local.identities.apply.bucket_grants) :
      grant.role == "roles/storage.objectViewer" || !contains(grant.prefixes, "plans/")
    ])
    error_message = "The apply reads plans/, it does not write there"
  }
}

run "no_identity_reaches_the_state_of_the_identities" {
  command = plan

  assert {
    condition = alltrue(flatten([
      for identity in values(local.identities) : [
        for grant in values(identity.bucket_grants) : [
          for prefix in grant.prefixes : !startswith("prod-identities/", prefix)
        ] if grant.bucket == var.state_bucket
      ]
    ]))
    error_message = "The CI must not rewrite its own rights: this root is applied by hand, and its state stays out of the CI's reach"
  }

  assert {
    condition = alltrue(flatten([
      for identity in values(local.identities) : [
        for grant in values(identity.bucket_grants) : length(grant.prefixes) > 0 if grant.bucket == var.state_bucket
      ]
    ]))
    error_message = "A grant on the state bucket without a prefix is a grant on every state it holds"
  }
}
