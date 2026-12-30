---
paths:
  - "apps/web/**"
---

# Slices of `apps/web`

Why: [ADR 0002](../../../docs/adr/0002-ddd-et-architecture-hexagonale.md) (feature-slice on the
front). Boundaries between projects are in [`module-boundaries.md`](../module-boundaries.md).

## Layout

```
apps/web/src/
  app/              the shell: routes (hash fragment), frame (<main>, <h1>, <nav>), its catalogue
  features/<slice>/ one capability the user has (photo-upload, upload-history, reconciliation, access)
    api/            calls to the API: transport, guards of the responses, failure kinds
    model/          readonly types, pure functions, type guards, state unions — no React
    ui/             screens, components and hooks of the slice; a subfolder per screen when there are several (list/, detail/)
    i18n/           fr.json, en.json
  i18n/             resources and typing of every catalogue: the front's composition root for texts
```

- **Add a segment only when it has content**: no empty folder, no placeholder file.
- **Role suffixes say what a file is**: `use-*.ts` for a hook, `*-screen.tsx` for a screen the shell
  routes to, `*.spec.ts(x)` beside what it proves.

## Dependencies

- **Imports go downward only**: `app` → `features` → `libs/shared/*`. A slice never imports the
  shell.
- **A slice never imports another slice.** What two slices need goes to a `libs/shared/*` lib, or
  is duplicated on purpose with a comment that says so — as the API contract is
  (`upload-history/model/history-entry.ts`): the web may not import the `scope:api` libs.
- Inside a slice: `ui` → `model`, `api` → `model`; `model` imports neither `ui` nor `api`.
- **The shell routes by hash fragment** (`#/historique`, `#/historique/<id>`), because the
  static host answers one page, at the root, with no URL rewriting. A route is declared in `app/routes.ts` and parsed by `parseRoute`.
  A slice, which may not import the shell, links with the hash of a route the shell declares
  (`href={`#/historique/${id}`}`): a new route is added to `routes.ts` first, with a spec of the
  shell that reaches it, and renaming one is a sweep over the slices
  ([`fix-twins.md`](../shared/fix-twins.md)).

## Model

- **The front's domain is thin**: `readonly` interfaces and pure functions, no classes, no
  factories. The backend owns the invariants; the front owns the shapes it reads and the states it
  shows.
- **A domain object is born at the border only**: in `api/`, from a response proven by a guard.
- **One read model per server representation**: a type whose fields are optional because one
  endpoint fills them and another does not is a type that lies. Write two.
- **A closed set is an `as const` array with its derived type** ([`typescript.md`](../typescript.md)).
