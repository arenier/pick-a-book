output "workload_identity_provider" {
  description = "Value of the GitHub variable GCP_WORKLOAD_IDENTITY_PROVIDER."
  value       = module.github_oidc.provider_name
}

output "service_accounts" {
  description = "Email of each identity. The workflow derives them from the project id: a renamed account must be renamed there too."
  value       = { for name, identity in module.identity : name => identity.email }
}
