# The address of the app: a Firebase Hosting site that serves the front and relays /api to Cloud Run
# (ADR 0016). Terraform holds the site alone. Its files and its relay are one version, published by the
# deployment: Terraform cannot send files, and a version is whole or not at all.

resource "google_firebase_hosting_site" "this" {
  provider = google-beta

  project = var.project_id
  site_id = var.site_id

  lifecycle {
    # A deleted site gives its name back to anyone, and with it the address of the app.
    prevent_destroy = true
  }
}
