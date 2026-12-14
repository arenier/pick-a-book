---
paths:
  - "**/*.{ts,tsx,mts}"
---

# Writing TypeScript

## Types proven, never asserted

- Strict TypeScript, no implicit `any`. The type-aware lint (`no-unsafe-*`) blocks a leaking `any`.
- **No `as`.** `typescript/consistent-type-assertions` with `assertionStyle: 'never'` fails
  `yarn lint` on an assertion.
  - To constrain a type without losing inference: **`satisfies`**.
  - When the type really is unknown at compile time (`process.env`, an HTTP response,
    `document.getElementById`): a **type guard** or an explicit check, which proves instead of
    asserting.
  - `as const` is not concerned: it narrows a literal, it asserts nothing.
- **No non-null `!`** (`typescript/no-non-null-assertion`): it asserts like `as`. Narrow with a
  check, or change the shape so the value cannot be absent.
- **No `any`** (`typescript/no-explicit-any`). A value from outside (an HTTP response, `JSON.parse`,
  `process.env`, a form) is **`unknown` until a schema or a guard proves it** — `zod` in an adapter
  ([`adapters.md`](backend/adapters.md)), a type guard in the web.
- **No bare primitives in the domain**: value objects that validate on construction.
- `@ts-expect-error` only with its reason, never `@ts-ignore` ([`comments.md`](comments.md)).

## Closed sets and unions

- **No `enum`** (`no-restricted-syntax` in `eslint.config.mjs`). A closed set is an `as const`
  array, and its type is derived from it:

  ```ts
  export const SCAN_OUTCOMES = ['completed', 'failed', 'pending'] as const;
  export type ScanOutcome = (typeof SCAN_OUTCOMES)[number];
  ```

- **A discriminated union rather than a bag of optional fields.** `{ kind: 'completed'; books }
  | { kind: 'failed'; reason }` cannot hold a failed scan with books; `{ books?: …; reason?: … }`
  can.
- **A `switch` on a union is exhaustive** (`typescript/switch-exhaustiveness-check`), and the
  translation of an error ends with `const unhandled: never = error`
  ([`error-policy.md`](backend/error-policy.md)): a new variant fails the build instead of falling
  into a `default`.

## Asynchronous code

The type-aware lint (`oxlint-tsgolint`) checks asynchronous correctness: `no-floating-promises`,
`no-misused-promises`, `await-thenable`, `promise-function-async`.

- A promise deliberately not awaited is marked with **`void`**.
- **A function that returns a `Promise` is `async`**, even without `await` in its body: a failure
  must **reject**, not throw synchronously. `require-await` is off for that reason
  ([ADR 0008](../../docs/adr/0008-lint-et-format-oxlint-oxfmt.md)). Do not "fix" an `async` that
  looks useless.

## Naming and language

- Files in `kebab-case`, classes in `PascalCase`, use cases named by an explicit verb
  (`pick-book-for-user.use-case.ts`).
- **English in code**: identifiers, comments, error messages, logs.
- In `apps/web`, no text shown to the user is written in code — see
  [`web-interface.md`](frontend/web-interface.md).
