---
paths:
  - "apps/api/src/**"
---

# Controllers and untrusted input — thin, bounded, validated at the edge

**Rule.** A controller turns HTTP into a command, calls one use case, and turns its `Result` into
HTTP. Everything a request carries is untrusted until proven, and every size it can choose has a
maximum. No business rule lives in a controller.

## Closed by default

Why: [ADR 0017](../../../docs/adr/0017-connexion-google-et-session-par-cookie.md). Holds from the
change that delivers spec 005: until then every route is open (spec 002, FR-012).

- **A route is refused without a session unless it says otherwise**: the guard is global, and opening
  a route is an explicit declaration on it, with its reason. Never a guard added route by route: the
  one forgotten is the open one.
- **A refusal is the same whether the resource exists or not.**
- **No `GET` changes what the user owns or starts paid work**: `SameSite=Lax` lets another site trigger one.
- **Every API response carries a private `Cache-Control`, errors included**: Firebase Hosting keeps a
  bare 404 for ten minutes, and would serve a `public` answer to a device signed out since ([ADR 0016](../../../docs/adr/0016-front-et-api-a-la-meme-adresse.md)).

## Thin

- **Parse, delegate, answer.** A controller method reads the request into a command, calls
  `execute`, and maps the `Result`: the value to a response, the `Err` through the exhaustive
  `switch` of `<context>-http-error.ts` ([`error-policy.md`](error-policy.md),
  [`adapters.md`](adapters.md)).
- **It handles border DTOs only, never a domain object** ([ADR 0003](../../../docs/adr/0003-orchestration-sans-event-bus.md)).
- **A response is rebuilt field by field from the DTO**, never the DTO spread or returned as is:
  whatever the use case one day adds does not leak (`store` returns `{ id }` only). The list, the
  detail and the scan of `shelf-photos.controller.ts` still return the DTO as is
  ([`docs/tech-debt/reponses-http-non-reconstruites.md`](../../../docs/tech-debt/reponses-http-non-reconstruites.md)):
  do not copy them.
- **A route that crosses contexts** goes through the orchestrating use case of `apps/api`, never
  through two use cases chained in a controller.

## Validated at the edge

- **The controller proves the HTTP shape; the domain proves the meaning.** The controller turns
  query parameters, multipart fields and path segments into the types of the command (`readLimit`,
  `readUpload`): a missing field is a `400` it raises itself. Whether the value is acceptable — a
  page size, an id, a media type — is the value object's or the use case's `Err`, so the `400` is
  the domain's word.
- **A query parameter is `unknown`** until read: a parameter given twice arrives as an array, and an
  empty one as `''`. Read it with a guard, never `as string`.
- **An id from the path reaches a typed column only once proven** (the value object's `of()`): an
  unproven value reaching a `uuid` column is a `500` instead of a `404`.
- **A command accepts only what its screen sends.** No field the server decides (owner, dates,
  status) is ever read from the request.

## Bounded

- **Every size a request chooses has a maximum, enforced before the work**: a page size (50 at most
  for the history), a file (multer's `limits.fileSize` on the interceptor, before buffering), a
  number of files (`maxCount`), the length of a string bound for a column or a provider prompt.
- **A daily cap is checked before any write or paid call** ([`storage.md`](storage.md),
  `CLAUDE.md` § Commandes). The throttler limits the rate per source; it is not a substitute for a
  maximum on what one request may ask.
- **Writing into another format neutralises its syntax**: a CSV or spreadsheet export prefixes a
  cell starting with `=`, `+`, `-` or `@`; a SQL identifier comes from a closed map, never from the
  request.

## Responses

- **A list answers `{ items, nextCursor }`**, `nextCursor` `null` on the last page, the cursor
  opaque to the client (`ShelfScanPageDto`). The same envelope for every list.
- **A response is complete for its screen**: the screen renders from it without a second call per
  item. Fields to display are joined in the same query ([`performance.md`](performance.md)).
- **No text meant for the user** — the web words a kind from its catalogue
  ([ADR 0011](../../../docs/adr/0011-internationalisation-de-l-interface.md)).

## Enforced

The HTTP specs (`*.http.spec.ts`) prove each refusal through real HTTP
([`api-tests.md`](api-tests.md)). The rest is review.
