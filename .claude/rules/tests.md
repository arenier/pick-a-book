---
paths:
  - "**/*.spec.{ts,tsx}"
  - "**/test-setup.ts"
  - "**/vitest.config.mts"
---

# Writing a spec

Vitest everywhere ([ADR 0007](../../docs/adr/0007-vite-et-vitest-outillage-unique.md)). Test code
has its own set of oxlint rules, in the `overrides` block of `.oxlintrc.json`; the list and its
survey are in [ADR 0008](../../docs/adr/0008-lint-et-format-oxlint-oxfmt.md).

- **File name in `*.spec.ts`**, never `*.test.ts` — `consistent-test-filename` fails it.
- **Import what you use** — `import { describe, expect, it } from 'vitest'`. Vitest's globals are
  off (no `globals: true`): a test file reads on its own.
- **On the front, no Testing Library auto-cleanup**: the `afterEach(cleanup)` is explicit in
  `apps/web/src/test-setup.ts`. Do not remove it.
- **Strict assertions**: `toStrictEqual` rather than `toEqual`, `toBe(true)` rather than
  `toBeTruthy`. Loose matchers assert instead of proving, like `as`. Lint enforces it.
- **Descriptions in English**: `it('rejects an empty image')`.
- **Two `it` with the same title in one `describe`** fail `yarn lint`.
- `vitest` is the only external import allowed besides `tslib` in `type:domain` and
  `type:application` (`allowedExternalImports`, `eslint.config.mjs`).
- **Specs of `apps/web`** read French, set by `test-setup.ts` (jsdom announces `en-US`). An unknown
  i18n key or a missing interpolation parameter fails the test.
- **Adapter specs**: against the real technology or on recorded responses — see [`tdd.md`](tdd.md).

## A test tells a story

- **A `describe` names a capability or an exported unit; an `it` is one scenario, named for its
  outcome** in the present tense: `it('refuses an upload once the daily cap is reached')`, never
  `it('works')` nor `it('calls the repository')`.
- **Every value an assertion depends on is readable in the test.** A builder may fill what the
  scenario does not care about; what the `expect` checks is written in the `it`. A reader must not
  open a fixture to know why the expected value is `3`.
- **Arrange, act, assert, in that order**, once per `it`. A second act is a second scenario.
- **`it.each` for a table of cases**, never a `for` loop around `it`.

## Doubles speak the language of what they replace

- **Never `vi.mock()`.** A dependency is injected (a port, a `fetch` parameter, a prop), and the
  test passes a double. A module mock couples the test to a file path and survives a refactor that
  broke the behaviour. `vi.stubGlobal('fetch', …)` is kept for the one place with no seam: a spec
  of the shell (`apps/web/src/app/`) that renders the real composition.
- **A double of a port is a class in `testing/`** that implements the port and carries the same
  rules as the real adapter ([`domain-modeling.md`](backend/domain-modeling.md)). The test asks it in
  the port's vocabulary (`repository.records.get(id)`), never through `mock.calls`.
- **`vi.fn` only for a plain callback** (a prop such as `onRescan`, an injected `fetch`), and its
  type is the real signature (`vi.fn<typeof fetch>()`).
- **A fixed state is a named constructor** (`aCompletedScan()`); a change mid-scenario is a method
  call, not a reassignment of the double's fields.

## A test earns its green

- **Seen red first.** A new test is run once with the guarded code broken (the condition
  inverted, the line removed) and must fail for the right reason. A test that never failed proves
  nothing ([`tdd.md`](tdd.md)).
- **Never prove a negative by waiting**: no `setTimeout`/`sleep` to show that something did *not*
  happen. Wait for a causal anchor (the next event that would come after it), then assert.
- **Never assert elapsed time.** Inject the clock or the delay ([`dates.md`](dates.md)).
