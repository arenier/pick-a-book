---
paths:
  - "apps/web/**"
  - "libs/shared/ui/**"
---

# Design system

Why: [ADR 0012](../../../docs/adr/0012-design-system-de-l-interface.md),
[note 0002](../../../docs/decisions/0002-grandes-lignes-du-design-system.md).

## Where a component lives

- **The interface is composed with `libs/shared/ui`.** The shadcn/ui components are copied there,
  and **every interface component that depends on no slice lives there too** (`PhotoPicker`,
  `PhotoPreview`, `BookTitle`). The slice keeps only what knows its business, and binds those
  components to its catalogue.
- **Only `libs/shared/ui` imports `radix-ui`** (`bannedExternalImports` on `type:app`).
- **A copied component comes in through a contract spec written first** (role, accessible name,
  44 px target, `motion-reduce`), then receives the minimal touch-ups that make it pass. The lib's
  `README.md` keeps the list.
- **No hard-coded string in a `libs/shared/ui` component**: a label it requires is a required prop,
  without a default, filled by the slice's catalogue ([`i18n.md`](i18n.md)).
- **Every prop of a component written here carries a JSDoc** — one sentence on what it means to the
  caller. A prop copied unchanged from shadcn/ui keeps its upstream form.

## Style

- **Tailwind classes on the theme tokens**: no CSS Module, no hard-coded colour, no arbitrary value
  when a token exists. One exception, the Google button (`features/access/ui/google-button.tsx`):
  its brand imposes its colours and its font (`specs/005-authentication/research.md` §10). oxfmt sorts the classes (`sortTailwindcss`); an unsorted order fails
  `yarn check`.
- **Classes are joined with `cn()`** (`libs/shared/ui/src/lib/cn.ts`), which resolves conflicts.
- **A box whose content can wrap or grow is sized with `min-h-*`**, never `h-*`: a fixed height
  clips a longer translation or a larger font. A fixed `h-*` is for single-line controls (`Button`,
  `Input`).
- **Touch targets are 44 px at least** (`min-h-11`, `h-11`): the app is used with a phone in hand
  in a shop.
- **Motion respects `motion-reduce`** (`motion-reduce:animate-none`).
- Dark mode follows the system: use the tokens, which carry both themes.

## Accessibility

- **Colour is never the only channel**: a state (failure, pending, completed) is also said in text
  or by an icon with its accessible name.
- **A tooltip only repeats what its trigger already names**; it never holds the only copy of an
  information.
- An icon that stands alone has an accessible name from the catalogue; a decorative one is
  `aria-hidden`.
