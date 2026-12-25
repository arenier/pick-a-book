output "origin" {
  description = "Origin of the site, scheme and host only. Built from the name: it is needed at plan time."
  value       = "https://${google_firebase_hosting_site.this.site_id}.web.app"
}
