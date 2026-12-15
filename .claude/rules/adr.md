---
paths:
  - "docs/adr/**"
  - "docs/decisions/**"
  - ".claude/rules/**"
  - "CLAUDE.md"
  - ".specify/memory/constitution.md"
  - "specs/**"
---

# Decision records — ADR

A decision nobody wrote down is argued again a year later, from scratch. The **issue** carries the
debate (options, weighted criteria, measurements), the **PR** closes it, and the **ADR** in
`docs/adr/` keeps the outcome: short, in French, never rewritten. The procedure and the template
are in [`docs/adr/README.md`](../../docs/adr/README.md): read it before writing or reviewing an ADR.

## What earns an ADR

A decision that is **cross-cutting** — it spans two bounded contexts or both apps, or it
establishes a convention a rule will encode — **and expensive to reverse**. Both, not either.
Anything narrower has its home: a note in `docs/decisions/`, a feature's spec and `research.md`, a
tech-debt entry, a module's `README.md` (table in the README). Going back on what an ADR in effect
settled always takes a new ADR, even when the change alone would fall below the bar (a fixed cost
undoes ADR 0004, hence [`infra.md`](infra.md)).

## Writing one

- **Four sections**: Contexte, Décision, Conséquences (with « Ce qui la rouvrirait », the measurable
  threshold that would reopen it), Alternatives écartées. The weighted criteria and the study of
  candidates stay in the issue. An empty section says « s.o. » and why, never disappears.
- **One decision per ADR.** "We take A, and also B" is two records.
- **The decision is falsifiable in the code**: someone can tell whether a file respects it.
- **It lands accepted: the merge of its PR is the decision.** There is no "proposed" status; what
  is still to be tried after the decision is a consequence, tracked by an issue or a tech-debt
  entry. A refusal lands accepted too, with a negative title.
- **An accepted ADR is never rewritten nor deleted.** To change course, write the one that
  supersedes it; the old one's status line becomes « Remplacé par [NNNN] » and the new one says
  « Remplace [NNNN] », in the same PR. A decision that falls with no successor becomes
  « Déprécié », in the PR that removes what it governed.

## Tying it to the rest

- **An ADR says why, a rule says what to do.** An ADR that establishes an execution rule creates or
  updates its rule in `.claude/rules/` in the same PR, and the rule links to the ADR without copying
  it. Without that, the decision binds nobody.
- **The one index is « Décisions actées » in `CLAUDE.md`**: every ADR in effect has its line there,
  added in the PR that merges it. `docs/adr/README.md` holds no table.
- **What tooling can check, it checks** (lint, CI). The rule then only points it out, with the way
  to see that the guard is alive.
- The constitution (`.specify/memory/constitution.md`) reflects these principles. It is updated
  with `/speckit-constitution`, never by hand.

## Claude's duty

- **Before a structural choice** — planning a feature, adding a dependency, a port, a context —
  list `docs/adr/` and read the records whose title touches the subject. The file names carry the
  titles.
- **When a decision meeting the bar is taken or about to be**, say so, name what it would bind, and
  stop there. Never decide in the user's place, and never write an ADR nobody asked for. A spec
  that runs into such a decision flags it rather than settling it in its plan.
