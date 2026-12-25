output "api_url" {
  description = "Default *.run.app URL of the API service."
  value       = module.cloud_run_api.service_url
}

output "web_url" {
  description = "Public HTTPS URL of the front — Google's shared storage.googleapis.com endpoint for the static-site bucket, no custom domain or CDN."
  value       = module.static_site.public_base_url
}

output "site_origin" {
  description = "Origin of the Firebase Hosting site that serves the front and relays the API (ADR 0016)."
  value       = module.firebase_site.origin
}

output "web_bucket_name" {
  description = "Static-site bucket the built front is uploaded to (`gcloud storage rsync ./dist gs://<name>`)."
  value       = module.static_site.bucket_name
}

output "artifact_registry_url" {
  description = "Docker repository path for `docker push` / `gcloud run deploy --image`."
  value       = module.artifact_registry.repository_url
}

output "region" {
  description = "The single region every resource runs in. Exposed so deploy tooling (yarn deploy:*) reads it from state instead of hardcoding it — one source of truth, portable to any deployer's own env."
  value       = var.region
}

output "backups_bucket_name" {
  description = "Bucket the weekly pg_dump job writes its snapshots to."
  value       = module.bucket.bucket_name
}

output "reference_photos_bucket_name" {
  description = "Bucket holding the recognition bench's reference shelf photos (issue #10) — upload with `gcloud storage cp`, never committed."
  value       = module.bucket_reference_photos.bucket_name
}

output "shelf_photos_bucket_name" {
  description = "Bucket the API keeps shelf photos in (specs/001-photo-upload), wired into its BUCKET_NAME."
  value       = module.bucket_shelf_photos.bucket_name
}

output "api_service_account_email" {
  description = "Runtime identity the API service runs as, holding its Secret Manager and shelf-photos bucket grants. The backup job has its own."
  value       = module.service_account_api.email
}

output "backup_job_name" {
  description = "The backup Cloud Run Job — what `yarn deploy:db-backup` updates and `gcloud run jobs execute` runs."
  value       = module.cloud_run_job_db_backup.name
}
