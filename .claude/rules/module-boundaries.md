---
paths:
  - "apps/**"
  - "libs/**"
  - "tools/**"
  - "eslint.config.mjs"
  - "package.json"
  - "tsconfig*.json"
---

# Module boundaries and bounded contexts

Why: [ADR 0002](../../docs/adr/0002-ddd-et-architecture-hexagonale.md) (hexagonal, feature-slice),
[ADR 0003](../../docs/adr/0003-orchestration-sans-event-bus.md) (orchestration),
[ADR 0010](../../docs/adr/0010-decoupage-bounded-contexts.md) (split). These rules are enforced by
the Nx `tags` and `@nx/enforce-module-boundaries` in `eslint.config.mjs`: a forbidden import fails
`yarn lint`.

## Dependency rules

- `domain` depends on nothing: no framework, no ORM, no HTTP, no other context.
- `application` depends on `domain` only and talks to ports, never to adapters.
- Nobody depends on `infrastructure` outside the composition root (`apps/api`).
- **A context never imports another context.** They meet in the orchestrator of `apps/api`, the
  only module of the repo that knows more than one context. It handles only **border DTOs** — never
  a domain object — and carries no rule a context could express.
- **`libs/shared/*` is importable by everyone and imports no context.** One lib per named subject
  (`shared/result`, `shared/ui`) — never a `common` or a `utils`.
- On the `web` side, a slice does not import the inside of another one: go through a shared lib.
- SQL, schema and migrations stay in `infrastructure`.

## Bounded contexts

- `recognition` and `bibliography` (reconciliation + enrichment) are founded in code; they meet in
  `apps/api/src/orchestration/`.
- `curation` (matching with the user's library, wish list and preferences) has its boundary
  decided but **no lib yet**: it arrives with its first implementation. Do not create it on a
  hunch before then.
- `access` (sign-in and sessions, [ADR 0018](../../docs/adr/0018-contexte-access.md)) knows no book, no
  photo, no owner of the content, and no context of the books knows it. The cookie and the route guards are
  HTTP: they stay in `apps/api/src/access/`.

## New Nx project

- It lives under `apps/*`, `libs/*/*` or `tools/*`, the only places covered by the Yarn workspaces
  glob. Anywhere else, it is not linked and loses its tags.
- It carries **the three tags** in the `nx.tags` field of its `package.json`. A project without a
  tag escapes the rules.

| Dimension | Values |
|---|---|
| `type:` | `domain`, `application`, `infrastructure`, `shared`, `app` |
| `context:` | `recognition`, `bibliography`, `access`, `curation`, `none` (shared libs) |
| `scope:` | `api`, `web`, `shared` |

- After moving a project: `yarn nx sync` to resynchronise the TypeScript references.

To check the guard is alive: add a forbidden import in `libs/recognition/domain` and see
`yarn lint` fail.
