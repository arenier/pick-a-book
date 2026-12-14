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
