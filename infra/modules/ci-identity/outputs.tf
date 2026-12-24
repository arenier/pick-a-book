output "email" {
  description = "The service account's email, for google-github-actions/auth's `service_account`."
  value       = google_service_account.this.email
}
