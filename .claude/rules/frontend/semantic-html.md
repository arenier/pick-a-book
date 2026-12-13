---
paths:
  - "apps/web/**"
  - "libs/shared/ui/**"
---

# Semantic HTML — the element says what it is

**Rule.** The right element before any `role`: assistive technologies, the keyboard and the
browser's own behaviours come with it for free (WCAG 1.3.1, 2.4.1).

## Landmarks and headings

- **The shell owns the page's frame**: one `<main>` and the one `<h1>`, in `apps/web/src/app/app.tsx`.
  A screen renders inside `<main>` and adds neither.
- **A screen's headings start at `<h2>`** and follow the outline, not the size wanted: style a
  heading with classes, never by picking another level.
- **A component of `libs/shared/ui` never fixes a heading level**: the slice passes the element or
  wraps it.
- **A repeated `<nav>` carries an `aria-label`** from the catalogue.

## Acting and navigating

- **A link navigates, a button acts.** Moving to another route (`#/historique`, the detail of an
  upload) is an `<a href>` ([`slices.md`](slices.md)); running something (upload,
  re-scan, retry) is a `<button>`. A link styled as a button keeps being an `<a>`
  (`buttonVariants`).
- **Never a `div` or `span` with a click handler.** A whole card that navigates is itself the
  `<a>` (`history-entry-card.tsx`), holding only phrasing content — no button nor second link
  inside, which a link cannot contain.
- A form control has a `<label>`, visible or not, from the catalogue; a placeholder is not a label.

## Lists and status

- **A list of items is a `<ul>`/`<ol>`.** When Tailwind's preflight removes the bullets, restate
  `role="list"`: WebKit (Safari, VoiceOver on the iPhone) drops the list semantics otherwise.
  `jsx-a11y/no-redundant-roles` allows exactly that exception in `.oxlintrc.json`, and a spec
  asserts the attribute, since jsdom cannot show the difference
  (`history-screen.list-role.spec.tsx`).
- **A wait is announced in an `<output>`** (implicit `role="status"`), an error in the `Alert` of
  `libs/shared/ui` (`role="alert"`) — see [`loading-states.md`](loading-states.md).
- An element used only as a technical marker (the sentinel of the infinite scroll) is
  `aria-hidden="true"`.
