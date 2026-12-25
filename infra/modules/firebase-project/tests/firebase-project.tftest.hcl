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
