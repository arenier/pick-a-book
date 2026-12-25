#!/usr/bin/env bash
# `yarn deploy:web`: builds the front and publishes it with the rights of the person who runs it, when
# the deployment workflow cannot. Everything it needs to know comes from the Terraform outputs.
set -euo pipefail
cd "$(dirname "$0")/../.."

output() { terraform -chdir=infra/envs/prod output -raw "$1"; }

yarn nx run-many -t build -p web site-publisher

HOSTING_SITE=$(basename "$(output site_origin)" .web.app)
REGION=$(output region)
# The project is the second part of the image registry: <region>-docker.pkg.dev/<project>/<name>.
GOOGLE_QUOTA_PROJECT=$(output artifact_registry_url | cut -d/ -f2)
GOOGLE_ACCESS_TOKEN=$(gcloud auth print-access-token)
export HOSTING_SITE REGION GOOGLE_QUOTA_PROJECT GOOGLE_ACCESS_TOKEN
export SITE_FOLDER=apps/web/dist API_SERVICE=pick-a-book-api

version=$(node tools/site-publisher/dist/main.js prepare)
node tools/site-publisher/dist/main.js release "$version"
