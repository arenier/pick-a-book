---
paths:
  - "apps/**"
  - "libs/**"
  - "tools/**"
  - "infra/**"
  - "docker/**"
  - ".github/**"
  - "docs/tech-debt/**"
  - "specs/**"
---

# Tech debt — repaid now, or logged in the same change

**Rule.** A known defect is never left only in a head, a chat or a PR comment. Either the change
repays it, or the same change logs it in [`docs/tech-debt/`](../../docs/tech-debt/), whose
[`README.md`](../../docs/tech-debt/README.md) holds the format of an entry.

## First, try to repay it

Before logging, ask whether this change can repay the debt now. Repay it in the same change when
**all four** hold:

1. it is inside the perimeter of the change (same context, same files or their twins);
2. it needs no decision of ADR level ([`adr.md`](adr.md));
3. it waits on nothing outside the repo (a provider, a deployment, a measurement on prod);
4. a test or a gate can prove it is repaid ([`tdd.md`](tdd.md)).

Otherwise, log it.

## Logging it

- **One file per subject, named by its subject** (`photo-orpheline-apres-vignette.md`), never by a
  counter or a date. In French, like the rest of `docs/` ([`language.md`](language.md)).
- An entry gives what the README asks: **the finding** (observed, not supposed), **why it was
  postponed**, **what should be done**, and **the signal to take it up again**. A trigger that
  nobody can observe ("when we have time") is not a trigger.
- **Add its line to the table of the README** in the same change.
- **The entry and its line in the README are deleted in the PR that repays it**, never before, and
  that PR says so.

## What counts as debt

- A deliberate shortcut (a missing timeout, a check without a lock, a gate run only by hand).
- **A limitation written anywhere else** — "for now", "until", "out of scope for this PR", "not yet"
  in a comment, a spec, a README or a PR description — is an entry too, and the prose links to it.
- A twin knowingly left behind ([`fix-twins.md`](shared/fix-twins.md)).
- Not debt: a feature not built yet that a spec schedules, or a decision taken in an ADR. Those
  have their own home.

## Claude's duty

When a change of yours takes a shortcut, or you notice a defect outside its perimeter, say it in
the PR description and either log it in the same change or propose the entry — never leave it to
memory.
