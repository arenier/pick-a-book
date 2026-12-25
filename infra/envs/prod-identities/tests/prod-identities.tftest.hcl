# What only the assembly can get wrong: which identity holds what (ADR 0015).
mock_provider "google" {}
mock_provider "google-beta" {}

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
    condition     = [for grant in values(local.identities.deploy.project_roles) : grant.role] == ["roles/firebasehosting.admin"] && local.identities.deploy.read_secrets == []
    error_message = "Publishing on Firebase Hosting is the one project-wide role the deployment holds, for want of a narrower one, and it reads no secret"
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

run "the_ci_manages_the_site_but_never_firebase_itself" {
  command = plan

  assert {
    condition = (
      contains([for grant in values(local.identities.apply.project_roles) : grant.role], "roles/firebasehosting.admin") &&
      contains([for grant in values(local.identities.plan.project_roles) : grant.role], "roles/firebasehosting.viewer")
    )
    error_message = "envs/prod declares the Hosting site (ADR 0016): without these roles, the CI can neither plan nor apply it"
  }

  assert {
    condition = alltrue(flatten([
      for identity in values(local.identities) : [
        for grant in values(identity.project_roles) : !startswith(grant.role, "roles/firebase.")
      ]
    ]))
    error_message = "Adding Firebase to a project cannot be undone: it is done here, by hand, and no identity of the CI may touch it"
  }
}

run "the_apis_firebase_needs_are_enabled" {
  command = plan

  assert {
    condition     = length(setsubtract(["firebase.googleapis.com", "firebasehosting.googleapis.com"], module.apis.enabled_apis)) == 0
    error_message = "Firebase cannot be added, nor a site created, through an API that is off"
  }
}

run "firebase_is_added_to_the_project_of_the_app" {
  command = plan

  assert {
    condition     = module.firebase_project.project_id == var.project_id
    error_message = "Firebase stays in a project for good: it must be the app's own"
  }
}
