---
paths:
  - "apps/web/**"
  - "libs/shared/i18n/**"
  - "libs/shared/ui/**"
---

# The `apps/web` interface

## Texts and translations

Why: [ADR 0011](../../../docs/adr/0011-internationalisation-de-l-interface.md).

- **No text shown to the user is written in code.** It goes through the i18next catalogue of its
  slice, `features/<slice>/i18n/{fr,en}.json` (the shell's in `app/i18n/`). French is the source
  language.
- **A key is added in both languages, in the same commit.**
- A slice reads its messages with `useMessages('<slice>')`, the facade of `libs/shared/i18n`.
  **Only this lib imports `i18next`, `react-i18next` and `i18next-browser-languagedetector`**
  (`bannedExternalImports` on `type:app`).
- `model/` and `api/` return a **failure type**, never a sentence. The UI translates it through an
  **explicit table**, never through a built key (`` t(`failure.${kind}`) ``), which would escape
  typing.
- The API never returns text meant for the user.
- `yarn nx translations web` reports a missing translation or a hard-coded text.

## Design system

Why: [ADR 0012](../../../docs/adr/0012-design-system-de-l-interface.md),
[note 0002](../../../docs/decisions/0002-grandes-lignes-du-design-system.md).

- **The interface is composed with `libs/shared/ui`.** The shadcn/ui components are copied there,
  and **every interface component that depends on no slice lives there too** (`PhotoPicker`,
  `PhotoPreview`, `BookTitle`). The slice keeps only what knows its business, and binds those
  components to its catalogue.
- **Only `libs/shared/ui` imports `radix-ui`** (`bannedExternalImports` on `type:app`).
- **Style in Tailwind classes on the theme tokens**: no CSS Module, no hard-coded colour. oxfmt
  sorts the classes (`sortTailwindcss`); an unsorted order fails `yarn check`.
- **A copied component comes in through a contract spec written first** (role, accessible name,
  44 px target, `motion-reduce`), then receives the minimal touch-ups that make it pass. The lib's
  `README.md` keeps the list.
- **No hard-coded string in a `libs/shared/ui` component**: a label it requires is a prop, filled
  by the slice's catalogue.
