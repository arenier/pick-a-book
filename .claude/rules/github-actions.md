---
paths:
  - ".github/**"
---

# GitHub Actions workflows

Why: the repo is public and its workflows hold credentials (Workload Identity Federation,
[ADR 0015](../../docs/adr/0015-deploiement-par-la-ci-wif-et-apply-approuve.md)). A workflow is code
that runs with the repo's token: it follows the same care as the code, plus what is specific to
CI. What the Terraform jobs do is in [`infra.md`](infra.md); which targets the CI checks is in
[`toolchain.md`](toolchain.md).

## Third-party code

- **Every action is pinned to a full commit SHA, its version as a comment**:
  `uses: actions/checkout@11d5960a… # v4.4.0`. A tag can be moved to other code after it was
  reviewed; a SHA cannot. The step « actions are pinned to a commit SHA » of `ci.yml` fails
  otherwise.
- **Dependabot keeps the pins up to date** (`.github/dependabot.yml`): one grouped PR a month,
  a release left to settle for seven days first. Its PR is reviewed like any other — read the
  release notes of each action it moves — and merged only with a green CI.
- **A pin bumped by hand** resolves the SHA the new tag points to
  (`git ls-remote --tags https://github.com/<owner>/<repo>.git`) and updates the SHA and the
  comment together. Dependabot then takes over from that version.
- `dependabot.yml` covers the actions only: npm packages and the toolchain are bumped by hand
  ([`toolchain.md`](toolchain.md)). Adding an ecosystem is a decision of its own, with its groups.
- Prefer an action from GitHub or from the tool's own maintainers; a script of a few lines in a
  `run:` beats an unknown action.

## Permissions and secrets

- **Every workflow declares `permissions:` at the top, as narrow as possible** (`contents: read`),
  and a job that needs more widens it for itself only, with a comment saying why
  (`id-token: write` for WIF).
- **No service account key in a secret**: WIF only ([`infra.md`](infra.md)).
- **A value from the event (`github.event.*`, `github.head_ref`, an input) never goes into a
  `run:` through `${{ }}`**: pass it through `env:` and quote the variable. Interpolated, a
  branch name or a PR title becomes shell code.
- A secret is never echoed, never written to a file that becomes an artifact, never passed on a
  command line that the log prints.

## Steps that can fail

- **A gate is a step of its own** that fails the job: never chained with `&&` after another, never
  piped through `grep` or `tee` without `set -o pipefail`. A gate only counts if it can fail.
- **Every multi-line `run:` starts with `set -euo pipefail`.**
- **Never `|| true` to let a gate pass.** It is allowed only where a non-zero exit is an expected
  answer and the next line reads it — a `grep` that finds nothing, a `diff` printed before
  `fail=1` — with a comment saying so.
- **A guard that reads text checks it read something**: an empty capture means a glob moved, not
  that everything agrees (the guards of `ci.yml` exit with an error on an empty match).
- **`!cancelled()`, never `always()`**, for a step that must run after a failure: `always()` also
  runs when the run was cancelled.
- Pure-text guards run first: they fail in seconds, before the install.

## Never on a pull request

- **No `plan`, `apply` or deployment on a PR**, and no secret exposed to a PR from a fork
  ([`infra.md`](infra.md)).
- A workflow triggered by hand (`workflow_dispatch`) that touches prod also obeys "never an `apply`
  without a read `plan`", whoever triggers it.
