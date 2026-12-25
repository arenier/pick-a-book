# Hermetic: mock_provider never talks to the real API.
mock_provider "google-beta" {}

variables {
  project_id = "pick-a-book-test"
}

run "adds_firebase_to_the_given_project_only" {
  command = plan

  assert {
    condition     = google_firebase_project.this.project == var.project_id
    error_message = "Firebase cannot be removed from a project: adding it to another one than the caller's is not undone by a revert"
  }
}

run "leaves_no_right_to_the_account_nobody_uses" {
  command = plan

  assert {
    condition = toset([for removed in google_project_iam_member_remove.admin_sdk : removed.role]) == toset([
      "roles/firebase.sdkAdminServiceAgent",
      "roles/iam.serviceAccountTokenCreator",
    ])
    error_message = "Firebase gives its Admin SDK account the right to act as any service account of the project, the default compute one, an editor, included. This app does not use that SDK"
  }

  assert {
    condition     = alltrue([for removed in google_project_iam_member_remove.admin_sdk : removed.member == "serviceAccount:firebase-adminsdk-fbsvc@pick-a-book-test.iam.gserviceaccount.com" && removed.project == var.project_id])
    error_message = "Only the Admin SDK account loses its roles: the other account of Firebase, its service agent, is what lets it manage the project"
  }
}
