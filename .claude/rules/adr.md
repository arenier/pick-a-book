---
paths:
  - "docs/adr/**"
  - "docs/decisions/**"
  - ".claude/rules/**"
  - "CLAUDE.md"
  - ".specify/memory/constitution.md"
---

# Writing an ADR, and tying it to the rules

- **The procedure is in [`docs/adr/README.md`](../../docs/adr/README.md)**: read it before writing
  or changing an ADR (numbering, switch conditions, study in the issue, index).
- **An accepted ADR is never rewritten nor deleted.** To change one's mind, write a new one, and
  the old one becomes "Remplacé par [NNNN]".
- **An ADR says why, a rule says what to do.** When an ADR establishes an execution rule, the same
  PR creates or updates the matching rule in `.claude/rules/`, and adds it to the index in
  `CLAUDE.md`.
- **A rule does not copy the ADR**: it gives the imperative and links to the ADR.
- **What tooling can check, it checks** (lint, CI). The rule then only points it out, with the way
  to see that the guard is alive.
- The constitution (`.specify/memory/constitution.md`) reflects these principles. It is updated
  with `/speckit-constitution`, never by hand.
