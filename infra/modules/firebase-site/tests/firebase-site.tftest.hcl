# Hermetic: mock_provider never talks to the real API.
mock_provider "google-beta" {}

variables {
  project_id = "pick-a-book-test"
  site_id    = "pick-a-book-trial"
}

run "creates_the_named_site_in_the_given_project" {
  command = plan

  assert {
    condition     = google_firebase_hosting_site.this.project == var.project_id && google_firebase_hosting_site.this.site_id == var.site_id
    error_message = "The name of the site is its public address: another one would leave the sign-in return address and every bookmark pointing nowhere"
  }
}

run "gives_the_origin_of_the_site_known_before_it_exists" {
  command = plan

  # Built from the name rather than read from the provider: WEB_ORIGIN and the sign-in return address
  # need it at plan time.
  assert {
    condition     = output.origin == "https://pick-a-book-trial.web.app"
    error_message = "The origin is a scheme and a host, with no trailing slash: the browser's Origin header is compared to it byte for byte"
  }
}

run "refuses_a_name_that_is_not_a_domain_label" {
  command = plan

  variables {
    site_id = "Pick_A_Book"
  }

  expect_failures = [var.site_id]
}
