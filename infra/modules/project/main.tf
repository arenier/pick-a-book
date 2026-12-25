# The project already exists (created by hand, before this infra was written) and hosts this app
# alone. This module only activates the APIs the rest of infra/ needs — it never creates a
# google_project or touches billing, and it never disables APIs or dependent services on destroy:
# two roots activate APIs here (envs/prod, envs/prod-identities), and a `terraform destroy` of one
# must not be able to take down the other.

resource "google_project_service" "this" {
  for_each = toset(var.apis)

  project = var.project_id
  service = each.value

  disable_on_destroy         = false
  disable_dependent_services = false
}
