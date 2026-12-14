---
paths:
  - "apps/web/**/*.spec.{ts,tsx}"
  - "libs/shared/ui/**/*.spec.{ts,tsx}"
  - "libs/shared/i18n/**/*.spec.{ts,tsx}"
  - "apps/web/src/test-setup.ts"
---

# Testing the web — what the user perceives

**Rule.** A web spec drives the interface as the user does and asserts what they perceive: roles,
accessible names, texts in French. It never asserts an implementation detail. How to write a spec
in general is in [`tests.md`](../tests.md).

## Setup

- **Vitest in jsdom, with Testing Library** (`apps/web/vite.config.mts`, `src/test-setup.ts`):
  explicit `afterEach(cleanup)`, French as the language, an unknown key or a missing parameter
  fails. The setups of `libs/shared/i18n` and `libs/shared/ui` only register the cleanup: a spec
  there that needs French or strict keys sets them itself.
- jsdom has no layout: a spec does not prove a size, a position or a visible style. Those are
  proven by a contract spec on the classes only when the class *is* the contract (`motion-reduce`,
  `min-h-11`), never as a proxy for a behaviour.

## Querying

- **By role and accessible name first** (`getByRole('button', { name: 'Relancer l’analyse' })`),
  then by label, then by text. **Never by test id or CSS selector**: the user sees neither.
- **The name is the French text of the catalogue**, written in the spec: the spec proves the
  wording too. A French typography space is written `\u00A0` ([`i18n.md`](i18n.md)).
- **`find*` waits for what comes after an await; `query*` proves an absence** — and only after the
  causal anchor that makes the absence meaningful (the result has arrived, then the spinner is
  gone), never after a sleep.

## Acting

- **Act through events on the elements the user touches** (`fireEvent.click` on the button,
  `fireEvent.change` on the input), never by calling a handler or a hook directly.
- **A double is passed through the screen's props** ([`web-ports.md`](web-ports.md)): the spec
  controls when the double answers (a promise it resolves) to see each state of the wait
  ([`loading-states.md`](loading-states.md)).

## Scope

- **A spec file covers a behaviour of a unit**, not a source file one-to-one: a large screen splits
  its specs by behaviour (`entry-detail-screen.spec.tsx`, `entry-detail-screen.rescan.spec.tsx`).
- **Each screen is reached once through the real shell** (`app/*.spec.tsx`), with the route it
  answers to; the other specs render the screen alone.
- **A component of `libs/shared/ui` has its contract spec** (role, accessible name, target size,
  `motion-reduce`), written before it is copied in ([`design-system.md`](design-system.md)).
