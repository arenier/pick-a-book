---
paths:
  - "apps/web/**"
  - "libs/shared/ui/**"
---

# Waits, errors and empty states — every wait has an exit

**Rule.** A screen that waits says so, in a way assistive technologies hear, and every wait ends
in one of three states the user can act on: the content, an error with a way out, or an empty state
with a next step.

## The state is a union

- **A screen's state is a discriminated union** (`loading` | `error` | `empty` | `loaded`, as in
  `model/history-state.ts`), produced by the slice's hook. Never a set of booleans (`isLoading`,
  `hasError`) that can contradict each other ([`typescript.md`](../typescript.md)).
- The screen renders each member, and the `switch` or the chain of `if` covers them all.

## Waiting

- **A wait is announced in an `<output>`** (implicit `role="status"`, polite), with the `Spinner` of
  `libs/shared/ui` and a sentence from the catalogue (« Chargement de l’historique… »).
- **Never `role="alert"` nor `aria-live="assertive"` for a wait**: it interrupts the user for
  something that is not a problem.
- **A wait for an action keeps the action's place**: the button shows it is busy, is disabled
  against a second click, and the rest of the screen stays.
- **A refresh keeps the content on screen** and shows the wait beside it; only a first load
  replaces the content with the wait.
- The spinner stops under `motion-reduce` ([`design-system.md`](design-system.md)).

## Exits

- **An error is said in the `Alert` of `libs/shared/ui`** (`role="alert"`), worded from the failure
  kind by an explicit table ([`i18n.md`](i18n.md)), **with a way out**: a retry button, or the step
  that unblocks (« réessayez demain » for a daily cap). A failure the user cannot act on still says
  what happened.
- **Tell failures apart when the user would act differently**: a server that cannot be reached is
  not an upload that does not exist, nor a daily cap.
- **An empty state says what is missing and offers the next step** (the history's empty state links
  to the upload screen).
- **Nothing the user did is lost to an error**: a photo already kept is said to be kept, and can be
  analysed again from the history.
