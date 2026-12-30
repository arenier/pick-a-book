---
paths:
  - "apps/web/**"
---

# Calling the API from the web — injected, proven, typed failures

**Rule.** What the web asks of the outside (the API, the browser's observers, the clock) reaches a
component through a seam the specs can fill, and what comes back is proven before it is used.

## The seam

- **Only `api/` calls `fetch`** (the shell wraps it once, in `app/api-behind.ts`, and hands it down),
  and it takes it as an option (`{ fetch?, baseUrl?, timeout? }`,
  default the global `fetch`, the configured base URL and `AbortSignal.timeout`): a spec replays
  without a network nor a wait.
- **Every request has a deadline**, its body included, sized for that request. A spec checks the
  wait each one asks for.
- **A screen receives the function it calls as a prop with the real one as default**
  (`list = listFromApi`, `load`, `rescan`, `submit`): a spec passes a double. A component below the
  screen receives callbacks, never the API module.
- **The shell passes the real one, bound to its own `fetch`** (`app/bound-api.ts`), which waits for
  the access of the device to be settled and sees the refusals
  (`specs/005-authentication/research.md` §9). A function of `api/` that asks for content is added
  there in the same change: left on its default, it escapes the sign-in.
- **The same for the browser**: what the browser provides and a spec cannot (an
  `IntersectionObserver`, `URL.createObjectURL`, a thumbnail maker) is a prop or a parameter with
  the browser's implementation as default (`observeEnd`).
- **Never `vi.mock()`** of an `api/` module ([`tests.md`](../tests.md)).

## Proving a response

- **A response is `unknown` until a type guard of `api/` or `model/` proves it**, field by field,
  all or nothing: a response that does not prove itself entirely is a failure, never a partial
  object. No `as`, no `zod` on the web side for now — guards, as `scan-shelf-photo.ts` and
  `history-entry.ts` do.
- **No answer at all is its own case**: `fetch` rejects only when nothing came back (a cut
  connection, a deadline passed), which is not a server that answered an error.
- **Each status the contract names maps to a failure kind.** When one status covers several
  failures (three `429`: analyses of the day, uploads of the day, rate limit), they are told apart
  by the body's `code`, **never by its `message`**; a code the front does not know is
  `unexpected`.

## Failures

- **`api/` returns a failure kind, never a sentence nor an exception for an expected case**: a
  network error, a `404`, a daily cap, a body off contract are kinds of a closed union
  (`model/upload-failure.ts`). The UI words them ([`i18n.md`](i18n.md)).
- **A kind exists because the user acts differently on it** ([`loading-states.md`](loading-states.md)):
  two statuses the user handles the same way share a kind.
