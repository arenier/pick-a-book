output "project_id" {
  description = "The project, once Firebase is in it: a Hosting site can only be created after."
  value       = google_firebase_project.this.project
}
