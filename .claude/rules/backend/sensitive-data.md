---
paths:
  - "apps/api/**"
  - "libs/*/infrastructure/**"
  - "libs/*/application/**"
  - "tools/**"
---

# Sensitive data — ids in logs, secrets nowhere visible

**Rule.** A log line, an error message or an HTTP response carries what an operator needs to find
the case — ids, kinds, counts — never the values behind them. A secret never appears in the repo,
a URL, a log or a response. The repo is public: what is written once is published.

## Logs

- **The logging module owns redaction** (`apps/api/src/logging/`): `redactSensitive` removes the
  keys of `SENSITIVE_KEYS` at any depth of plain objects and arrays, and the request line carries method, path, status and
  duration — never headers, query string or body (see the logging paragraph of `CLAUDE.md`).
  An `Error` is left as it is, for pino to serialise: never set a secret on an error's property.
  Redaction goes by key, so it never sees a secret inside a string.
- **A new secret is added to `SENSITIVE_KEYS` in the same change as its variable**, with a case in
  `redact-sensitive.spec.ts`. The list names provider keys one by one: a key it does not name
  (the next provider's) goes through.
- **A hand-written log line carries ids, never values**: the scan id, the owner id, a kind, a byte
  count — not a book title, an author, the photo's bytes, what a provider read in the photo.
- **In `apps/api`, log with Nest's `Logger`**, never `console.*`: `console` bypasses pino and its
  redaction. Two known exceptions: the startup failure in `main.ts`, printed before the logger
  exists, and the `console.error` of `ScanStoredShelfPhotoUseCase`, for want of a logging port
  ([`CLAUDE.md`](../../../CLAUDE.md)). Neither carries a secret; a third one needs the same
  justification in its comment.
- `domain` and `application` know no logger. A use case that needs to report something returns it
  (as `ignoredThumbnail` does) and the controller logs it.

## Errors

- **An error message never interpolates a secret or a URL with credentials.** A provider's
  *refusal* (its status and the body of its error answer) goes into the `ShelfScanFailed` message,
  logged at `error` level so that an operator sees the quota or the model it names; the caller gets
  a generic message (`orRespondWithError` in `shelf-photos.controller.ts`, `contracts/scan-api.md`
  §2 of spec 001). A *successful* answer — the books read — is never logged.
- **A failed query is logged without its parameters.** Drizzle writes them into the message of its
  error; the global filter keeps the statement and the code of the cause. An adapter that logs such
  an error itself must do the same.
- The global filter answers a generic `500` with no stack ([`error-policy.md`](error-policy.md)).

## Secrets

- **A credential travels in a header or a body, never in a path or a query string**: URLs end up
  in access logs, browser history and proxies.
- **Secrets live in Secret Manager, created empty** ([`infra.md`](../infra.md)), and reach the API
  through the environment, validated at startup ([`adapters.md`](adapters.md)). Never in
  `.env.example`, a fixture, a recorded response or a test.
- **A session is a secret** ([ADR 0017](../../../docs/adr/0017-connexion-google-et-session-par-cookie.md)):
  its value lives in the cookie alone, the database keeps its hash, and no token from Google is stored.
- **The address of an allowed account is personal data**: never in the repo, a Terraform variable
  file, a fixture or a log line.
- **A recorded provider response is scrubbed before commit**: no key, no account id, no signed URL
  in `recorded/`.
- An outgoing `User-Agent` names the project, never a person or an e-mail
  ([`bibliography.md`](bibliography.md)).

## Enforced

`redact-sensitive.spec.ts` and `logging.http.spec.ts` prove the redaction end to end. To check it
is alive: log an object holding `{ apiKey: 'x' }` in a spec of the logging module and see the value
come out as redacted. The rest is review.
