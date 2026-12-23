output "pool_name" {
  description = "Full resource name of the pool, which the identities' bindings are built from."
  value       = google_iam_workload_identity_pool.this.name
}

output "provider_name" {
  description = "Full resource name of the provider, for google-github-actions/auth's `workload_identity_provider`."
  value       = google_iam_workload_identity_pool_provider.this.name
}
