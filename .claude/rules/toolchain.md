---
paths:
  - "mise.toml"
  - ".github/renovate.json5"
  - "package.json"
  - ".yarnrc.yml"
  - "nx.json"
  - "**/project.json"
  - "docker/**"
  - ".github/workflows/**"
  - "**/vite.config.mts"
  - "**/vitest.config.mts"
  - ".oxlintrc.json"
  - ".oxfmtrc.json"
  - "eslint.config.mjs"
---

# Toolchain

## Versions

- **`mise.toml` at the root is the only source of versions** (Node, Yarn, Terraform, tflint,
  checkov). The CI installs them from the same file (`jdx/mise-action`)
  ([ADR 0001](../../docs/adr/0001-stack-et-monorepo-nx.md), amendment of 2026-09-28).
- **Exact pins, never a range.** Also holds for `oxlint-tsgolint`.
- The `Dockerfile`s of `docker/` and the `engines`/`packageManager` fields of `package.json` keep
  their copy of the versions: the CI guard "toolchain pins agree" compares them with `mise.toml`.
  Changing a version means changing it everywhere in the same commit.
- `nodeLinker: node-modules` in `.yarnrc.yml` — no Plug'n'Play.
- The Postgres client (`psql`, `pg_dump`) stays outside mise: `brew install libpq`.

Two traps:

- on npm, `yarn@latest` is **1.22.22** (Yarn Classic). The modern line is published as
  `@yarnpkg/cli`, and the ready-to-use binary as `@yarnpkg/cli-dist`;
- **Node 26 no longer ships Corepack.** The `packageManager` field is not enough: `mise.toml`
  declares Yarn by its npm package (`"npm:@yarnpkg/cli-dist"`), and the Docker images install it
  explicitly (`npm i -g @yarnpkg/cli-dist@<version>`).

## Updates: Renovate

[`.github/renovate.json5`](../../.github/renovate.json5) proposes, **never merges**: a PR is reviewed,
its CI green, then merged by hand.

- **On the first of the month**: one grouped PR for everything that is not a major (npm, toolchain,
  actions, images, Terraform providers), and one that refreshes `yarn.lock` for the transitive
  dependencies. A release is at least seven days old before it is proposed.
- **A security fix on a direct dependency** comes at once, in a PR of its own. On a transitive one, it
  waits for the monthly refresh of `yarn.lock`, or for a refresh done by hand.
- **A major waits for a tick** in the "Dependency Dashboard" issue. So does checkov, whose releases do
  not all publish the binary mise installs: check the release assets first.
- **Never proposed**: Nx (`nx`, `@nx/*`), moved as a whole by `yarn nx migrate`; Yarn outside 4.x; a
  major of Node or Postgres. A major of the `undici` forced under Nx is held back too, with limits: do
  not merge one ([why](../../docs/tech-debt/undici-force-pour-nx.md)).
- **A new pin must be seen by Renovate.** One that no built-in manager reads gets a `customManagers`
  entry, in the change that adds it. Do not repeat a version in a comment or a README: nothing
  updates it there.
- A PR that moves only some of the copies of a pin is stopped by "toolchain pins agree" or
  "Postgres pins agree": tick its rebase box once the late image is out.

## Build and test: Vite and Vitest everywhere

Why: [ADR 0007](../../docs/adr/0007-vite-et-vitest-outillage-unique.md).

- One `vite.config.mts` per app, one `vitest.config.mts` per lib, `tsc` to compile the libs.
- **Neither webpack nor Jest.** The Nx Node app generators still offer webpack: do not keep what
  they write.
- `apps/api/vite.config.mts` goes through **SWC** (`unplugin-swc`): neither esbuild nor Oxc emit
  the decorator metadata NestJS needs. Without it, injection breaks **at runtime**, not at compile
  time.

## Lint and format: oxlint + oxfmt

Why, and the survey of the rules kept and dropped:
[ADR 0008](../../docs/adr/0008-lint-et-format-oxlint-oxfmt.md).

- **oxlint** is the main linter, in strict categories, run with `--type-aware`.
- **`oxlint-tsgolint` is required**: without it, `yarn lint` stops on
  `Failed to find tsgolint executable`.
- **ESLint is kept only for what oxlint cannot express**: `@nx/enforce-module-boundaries` and
  `@nx/dependency-checks`, based on the Nx graph, and `no-restricted-syntax`, which bans `throw`
  and `unwrap` in `domain` and `application` ([`error-policy.md`](backend/error-policy.md)).
- **`eslint-plugin-oxlint` stays last** in `eslint.config.mjs`: it switches off the duplicates.
- The **`overrides`** block of `.oxlintrc.json` targets `**/*.{spec,test}.{ts,tsx}`. That scope is
  not decorative: without it, the rules of the `vitest` plugin also constrain `main.ts`.
- Each strict rule switched off is so for a reason traced in ADR 0008 (React 19 JSX runtime, the
  API's CommonJS, NestJS modules). Switching off another one goes through the ADR.
- **oxfmt** replaces Prettier (`singleQuote`, `printWidth: 100`) and does not touch Markdown.
- Adopting Oxc does not reopen ADR 0007: SWC stays the build's transpiler.

### Suppressing a finding

- **The directive of the tool that owns the rule**: `// oxlint-disable-next-line <rule>` for an
  oxlint rule (the TypeScript, React, a11y, import rules), `// eslint-disable-next-line <rule>` only
  for what ESLint keeps (`@nx/enforce-module-boundaries`, `@nx/dependency-checks`,
  `no-restricted-syntax`). ESLint does not read an `oxlint-disable` directive, and naming the tool
  tells the reader which linter the line silences.
- **The rule named, the reason on the same line**: `// oxlint-disable-next-line
  react/no-array-index-key -- two spines can carry the same title` ([`comments.md`](comments.md)).
  Never a blanket `disable`, never a file-wide `disable` without its reason at the top.
- **The directive sits right above the line the linter reports**, which in multi-line JSX can be an
  attribute's line rather than the element's: run `yarn lint` to see the line before placing it.
- **A rule switched off for the whole repo goes through ADR 0008**, not through repeated
  directives.

## `yarn check` and the CI check the same targets

- CI: oxlint and oxfmt on the whole repo, then `nx affected -t lint typecheck test build
  translations` (base computed by `nrwl/nx-set-shas`). `yarn check`: the same, in `run-many`.
  `affected.legacy` in `nx.json` keeps every target of a touched project running: without it, Nx 24
  selects single tasks.
- The only assumed difference is the selection of projects. The guard "check and CI verify the
  same targets" fails if the list of Nx targets or one of the two Oxc steps diverges: adding a
  target means adding it on both sides.
