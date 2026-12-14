---
paths:
  - ".claude/**"
  - "docs/**"
  - "specs/**"
  - "apps/**"
  - "libs/**"
  - "tools/**"
  - "CLAUDE.md"
  - "**/README.md"
---

# One language per surface

**Rule.** Each surface has one language, and a file never mixes two. What an agent reads to work
(code, `.claude/**`) is in English; what documents the project for its author (docs, specs, PR
bodies) is in French.

| Surface | Language |
|---|---|
| Code: identifiers, comments, error messages, logs, test descriptions | English |
| `.claude/**`: rules, agents, skills, hooks | English |
| Commit messages and PR titles ([`commits-and-pull-requests.md`](commits-and-pull-requests.md)) | English |
| PR bodies and PR comments | French |
| `docs/**` (ADRs, decision notes, tech debt), `specs/**`, `CLAUDE.md`, the `README.md` files | French |
| Text shown to the user | French source, English translation, both in the i18n catalogues ([`web-interface.md`](frontend/web-interface.md)) |
| Chat with the user | French |

- **French quoted inside an English file stays French**, inline and in quotes: a heading of
  `CLAUDE.md` (`§ Commandes`), a product label, a status name decided in an ADR (« non vérifié »).
  Do not translate a quotation: the reader must be able to search for it.
- **A file is written in its surface's language from its first line.** A rule drafted in French
  "for now" is a rule that stays French.
- An agent whose `description` is in another language than its body still counts as mixed: the
  description is part of the file.
- When a surface is missing from the table, add a line here in the same change rather than
  guessing.
