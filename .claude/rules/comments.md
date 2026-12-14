---
paths:
  - "apps/**"
  - "libs/**"
  - "tools/**"
  - "infra/**"
  - "docker/**"
  - ".github/**"
  - "*.config.{mjs,mts,ts}"
  - "cloudbuild*.yaml"
---

# Comments — say what the code cannot

**Rule.** A comment carries what the code cannot show: why this way and not the obvious one, the
constraint from outside (a provider quirk, an ADR, a platform limit), the trap a maintainer would
fall into. What the code already says, it does not repeat.

## Two kinds

| Kind | Form | For whom | Says |
|---|---|---|---|
| Contract | `/** … */` on an export | the caller | what it promises, what it refuses, what a parameter means when the type cannot say it |
| Note | `//` inside a body | the maintainer | why this line looks wrong but is right |

## Delete

- A comment that **restates the code** (`// increment the counter`, `/** The title. */` on `title`).
- A comment that **narrates history** — "previously", "no longer", "now uses", "was moved from".
  History lives in git; a reader of the code needs the present.
- A **label** for the obvious (`// imports`, `// constructor`).
- **Commented-out code.** Git keeps it.

## Write

- **Cite a durable path, never a number that rots**: link the ADR file, the rule, the spec
  (`specs/002-upload-history/spec.md` FR-017), not "PR #82" or "see the slice of last week".
- **A `TODO` names its consequence and its owner place**: either `TODO(#<issue>): <what breaks
  until then>`, or a line in [`docs/tech-debt/`](../../docs/tech-debt/) ([`tech-debt.md`](tech-debt.md))
  linked from the comment. A bare `TODO` is not allowed.
- **No ALL CAPS** for emphasis (`IMPORTANT`, `NEVER`): say why it matters instead.
- In English ([`language.md`](language.md)); French quoted from the product stays French.

## Suppressions

- **A lint suppression carries its reason on the same line**:
  `// oxlint-disable-next-line <rule> -- <why this case is the exception>`. Name the rule, never a
  blanket `disable`.
- **`@ts-ignore` is forbidden**; `@ts-expect-error` is allowed with its reason
  (`typescript/ban-ts-comment` fails `yarn lint` otherwise). An expected error that disappears then
  fails the build, which `@ts-ignore` would hide.
- A `# checkov:skip=` follows the same rule ([`infra.md`](infra.md)).

## Enforced

`typescript/ban-ts-comment` in `.oxlintrc.json`. The rest is review: comments are read at each PR.
