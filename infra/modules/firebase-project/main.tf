# Adds Firebase to a GCP project that already exists, for Hosting (ADR 0016). It cannot be undone: Google
# offers no way to remove Firebase from a project, and destroying this resource only drops it from the state.

resource "google_firebase_project" "this" {
  provider = google-beta

  project = var.project_id

  lifecycle {
    prevent_destroy = true
  }
}

# With itself, Firebase brings an account for its Admin SDK, which may act as any service account of the
# project. Nothing here uses that SDK. The account stays, with no right: Firebase owns it. Would Firebase
# give a role back, the next plan shows it.
#
# Both removals rewrite the same policy at once, and Google refuses the second with a 409: nothing is
# lost, apply again.
resource "google_project_iam_member_remove" "admin_sdk" {
  provider = google-beta
  for_each = toset(["roles/firebase.sdkAdminServiceAgent", "roles/iam.serviceAccountTokenCreator"])

  project = google_firebase_project.this.project
  role    = each.value
  member  = "serviceAccount:firebase-adminsdk-fbsvc@${var.project_id}.iam.gserviceaccount.com"
}
