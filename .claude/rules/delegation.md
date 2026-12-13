# Delegating to the Haiku sub-agents

Applies to the whole repo. The agents are in [`.claude/agents/`](../agents/), each with
`model: haiku`.

**Rule.** The main model keeps the design and the writing of code; it delegates bounded work where
only the result matters. A sub-agent works in its own context and returns only a summary: that is
what keeps the main context light and the usage limits far away.

## To delegate

| Need | Agent |
|---|---|
| Locate a symbol, a usage, a wiring; know which files touch a subject | `explorer` |
| Run lint, typecheck, test, build, format and get only the failures | `check-runner` |
| Check the fr/en translations and the hard-coded text of `apps/web` | `translations-auditor` |
| Check that the values maintained by hand (daily caps: API, `.env.example`, `infra/envs/prod`, `CLAUDE.md`) agree | `config-sync-auditor` |
| Check the indexes (rules in `CLAUDE.md`, ADRs in `docs/adr/README.md`) and the relative links of the docs | `docs-index-auditor` |
| Replay the guards of `infra/` (fmt, validate, tflint, `terraform test`, checkov), never an `apply` | `infra-checker` |

A search that takes more than one or two `Grep`/`Glob` queries, or a command whose raw output is
of no use, is delegated **before** doing it oneself.

## To keep

- Writing or changing code, **tests first** ([`tdd.md`](tdd.md)).
- Everything that touches `domain` and `application`, module boundaries, the error policy.
- ADRs, specs, decisions: a sub-agent does not decide.
- Reading in full the file one is about to change.

## Framing the delegation

- **One task, one deliverable.** Give the precise question, the perimeter (project, folder) and
  the expected answer format.
- **A sub-agent's result is a lead, not a proof.** Before relying on a `file:line` it reports to
  change code, re-read that file.
- **A failure reported by `check-runner` is fixed by oneself**, regression test first; the
  sub-agent never fixes.
- Not to be confused with the native worktrees of `.claude/worktrees/`
  ([`always-work-in-a-worktree.md`](always-work-in-a-worktree.md)): here the point is to isolate a
  *context*, not files.

## Adding an agent

An agent is justified by a **repeated, bounded, checkable** task. It declares `tools` as narrowly
as possible (read-only by default) and `model: haiku` as long as the task needs no reasoning. As
soon as a task needs judgement (review, arbitration), it stays with the main model.
