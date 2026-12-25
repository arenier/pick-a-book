terraform {
  required_version = ">= 1.9"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 7.0"
    }
  }

  # Same bucket as envs/prod, another prefix: the CI is granted `prod/` and `plans/`, never this one.
  backend "gcs" {
    bucket = "pick-a-book-tfstate"
    prefix = "prod-identities"
  }
}
