---
paths:
  - "infra/**"
  - "cloudbuild.yaml"
  - ".github/workflows/deploy.yml"
---

# Terraform infrastructure

Why: [ADR 0004](../../docs/adr/0004-hebergement-cloud-run.md) (Cloud Run + bucket, near-zero
budget), [ADR 0009](../../docs/adr/0009-outillage-iac-terraform.md) (Terraform). Full manual:
[`infra/README.md`](../../infra/README.md).

## Structure

- **One module per resource** under `infra/modules/<name>/`: `main.tf`, `variables.tf`,
  `outputs.tf`, `versions.tf`, `tests/`. The main resource is named `this`.
- **Only a root config (`infra/envs/*/main.tf`) wires modules together.** A module never
  depends directly on another one.
- Nothing hard-coded in the deployment scripts: project, region, bucket are read from
  `terraform output`. Only the `deploy:*` scripts run from a workstation do so: a CI deployment
  never reads the state (see "Deploying through the CI").

## Tests first

Systematic TDD ([`tdd.md`](tdd.md)): the assertion is written before the resource.

- Every module **and** every env has its tests in `tests/*.tftest.hcl`, in `command = plan` with
  `mock_provider`: hermetic, without credentials or cost.
- Module tests prove the behaviour of a resource; those of `envs/prod` prove the **wiring**
  (derived names, the secrets contract the API depends on, each service's own identity), which no
  module test can see.
- An assertion's `error_message` says **why** the property matters, not only what is expected.
- The CI coverage gate counts `run` blocks: a folder without a `run` fails, an empty `.tftest.hcl`
  too.

## Security and cost

- **checkov runs in CI.** A `# checkov:skip=CKV_…` is allowed only with its reason on the same line
  (cost, deliberate intent), never to silence a finding.
- **Least privilege**: one service account per service or job, one permission per need.
- **Secrets created empty**, their value set out-of-band (`gcloud secrets versions add`). Only
  exception: `DATABASE_URL`, output of a managed resource, which may go through the state.
- **No personal data nor secret in `prod.auto.tfvars`** — the repo is public. They go through the
  environment (`NEON_API_KEY`, `TF_VAR_alert_email`).
- **No fixed cost** without a new ADR: no load balancer, no Cloud CDN, `min_instances = 0`.

## Applying

- **No GCP sandbox**: `plan` is the only safety net before an `apply` that touches prod. Never run
  `terraform apply` before the user has read the `plan`.
- The state bucket `pick-a-book-tfstate` is managed by hand, outside Terraform: do not import it.

## Deploying through the CI

Why: [ADR 0015](../../docs/adr/0015-deploiement-par-la-ci-wif-et-apply-approuve.md), and
[note 0005](../../docs/decisions/0005-deploiement-en-deux-lancements.md) for the two runs that leave
time to read the plan. The workflow is `.github/workflows/deploy.yml`.

- **The CI's own identities live in `infra/envs/prod-identities`, applied by hand only**, with the addition of
  Firebase to the project, which cannot be undone. Never move
  them to `envs/prod`, nor grant the CI that state's prefix: it could rewrite its own rights. A new
  resource type or runtime account in `envs/prod` needs its role there first.
- **The logs and summaries are public**: print addresses and actions of a plan, never its text.
- **Never let the CI start a Cloud Build**: it runs as the default compute account, an editor of
  the project.

- **No service account key** in a GitHub secret: Workload Identity Federation, one identity per
  role (deployment, `plan`, `apply`), each bound to its environment and to `main`.
- **The state and a plan file contain secrets.** The plan never travels as a GitHub artifact
  (public repo): it goes through the `plans/` prefix of the state bucket.
- **The deployment identity does not read the state.** Non-secret values come from GitHub variables
  or `gcloud ... describe`, not from `terraform output`.
- **`apply` applies the plan file that was read**, never a fresh `plan`, and only from `main`. A
  `destroy` or a `replace` in the plan fails the job: that is handled by hand.
- **Deployment after `apply`**, image tagged with the commit SHA, Cloud Run redeployed by an
  explicit `gcloud run deploy` (Terraform ignores the image).
- **Never a `plan` nor an `apply` on a PR**: the `terraform` job of `ci.yml` stays hermetic.
- The rule "never an `apply` without a read `plan`" (previous section) also holds when the workflow
  is triggered by Claude Code's tool: the condition on the actor does not stop it, only this rule
  does.
- Local = CI: `terraform fmt -check -recursive infra`, then `validate`, `tflint`, `terraform test`
  and `checkov`, exact commands in the `terraform` job of `.github/workflows/ci.yml`.
