# Adds Firebase to a GCP project that already exists, for Hosting (ADR 0016). It cannot be undone: Google
# offers no way to remove Firebase from a project, and destroying this resource only drops it from the state.

resource "google_firebase_project" "this" {
  provider = google-beta

  project = var.project_id

  lifecycle {
    prevent_destroy = true
  }
}
