# Twins — a change reaches everything that says the same thing

**Rule.** A rename, an inverted invariant or a fix is not done when the file at hand is: it is done
when every place that states the same thing has followed, or the change says why one has not.

## Sweep before committing

- **A rename or a flipped invariant is grepped over the whole repo** — code, comments, `README.md`
  files, `docs/`, `specs/`, `.claude/**`, `CLAUDE.md`, workflows, tests, i18n catalogues. Each hit is
  updated, or deliberately left with its reason.
- **A fix reaches its twins.** The same defect in a sibling (the other slice, the other adapter of
  the port, the in-memory double) is fixed in the same change, or the PR says why not. A twin left
  behind on purpose becomes a line in [`docs/tech-debt/`](../../../docs/tech-debt/)
  ([`tech-debt.md`](../tech-debt.md)).

## Twins to check by default

| When you change | Also look at |
|---|---|
| A port's contract | its real adapter **and** its in-memory double in `testing/` — the double carries the same rules ([`domain-modeling.md`](../backend/domain-modeling.md)) |
| One adapter of a port | the other adapters of that port (Gemini and Qwen share prompt and validation, [`adapters.md`](../backend/adapters.md)) |
| A border DTO or an API response | the web slice's local copy of the contract (`features/*/model/`), which is deliberately duplicated |
| A daily cap, its default or validation | the API, `.env.example`, `infra/envs/prod` and `CLAUDE.md` — the `config-sync-auditor` agent checks them |
| An environment variable | `apps/api/src/config/environment.ts` and its spec, `.env.example`, `infra/envs/prod`, `docker-compose.yml` |
| A table that holds sessions (`libs/access/infrastructure`) | the list of tables whose rows stay out of the backup, in `tools/db-backup/src/lib/pg-dump.ts` |
| A rule or an ADR | its line in `CLAUDE.md` (rules table, « Décisions actées »), checked by the `docs-index-auditor` agent; the rule an ADR binds and the constitution, which no agent checks — read them |
| A user-facing text | both catalogues, `fr.json` and `en.json` |
| A design token, the typography or the dark mode | [note 0002](../../../docs/decisions/0002-grandes-lignes-du-design-system.md), the `libs/shared/ui` stylesheet, and `apps/web/DESIGN.md` with its sidecar ([`impeccable.md`](../frontend/impeccable.md)) |
| Code | the prose that describes it: the lib's `README.md`, the rule, the spec |

## Look-alikes that are not twins

Two things that look the same but answer different rules stay apart — the two `DetectedBook` of
`photo-upload` and `upload-history` are separate copies of one contract, not a duplication to
merge. When you leave such a pair apart, the change says so in one line, so the next reader does
not "fix" it.

## In the PR

The description names the twins checked and the ones left behind, with the reason
([`commits-and-pull-requests.md`](../commits-and-pull-requests.md)).
