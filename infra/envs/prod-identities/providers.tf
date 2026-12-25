provider "google" {
  project = var.project_id
  region  = var.region
}

# The Firebase API refuses a personal account that names no project to count its requests against, and this
# root is applied by one.
provider "google-beta" {
  project               = var.project_id
  region                = var.region
  billing_project       = var.project_id
  user_project_override = true
}
