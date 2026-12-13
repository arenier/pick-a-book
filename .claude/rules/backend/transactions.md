---
paths:
  - "libs/*/infrastructure/**"
  - "libs/*/application/**"
  - "libs/*/domain/**"
---

# Transactions — short, local, inside the adapter

**Rule.** A transaction exists for atomicity between several writes, or between a check and the
write it guards. It holds a pooled connection to Neon for its whole life: it stays short, local to
the database, and invisible to `application`.

## When

- **Several writes that must land together**, or **a check and its write** that another request
  could interleave (the analyses of the day counted, then the attempt inserted).
- A single insert or update needs none: Postgres makes it atomic.

## Where

- **The transaction lives inside one adapter method**, which the port names for what it does in
  domain terms (`startAttempt`, `settle`, `createPending`). `application` never opens, passes or
  sees a transaction: the port's contract is atomic, its implementation chooses how.
- **A race that costs something is closed in the database**, by an advisory lock taken in the
  transaction (`pg_advisory_xact_lock`, released at commit) or by a constraint — never by a check
  in TypeScript followed by a write. The daily analysis cap is: each analysis is a paid VLM call.
  The key of a lock is derived from the thing it protects, in one place.
- **A race left open is a decision written where the check is**: the upload cap is a plain count
  without lock, because an upload has no unit cost and a few past the cap do no harm — and its
  comment says so (`checkUploadQuota`). Without that sentence, a reviewer must assume a bug.
- An in-memory double reproduces the same atomicity and uniqueness
  ([`domain-modeling.md`](domain-modeling.md)), or the use case's tests prove nothing about the race.

## What never goes inside

- **No network call** — no VLM, no BnF, no bucket write — while a transaction is open: the
  connection stays held for the provider's whole latency, and a provider failure would roll back
  writes that had nothing to do with it. Do the call outside: reserve in a first transaction,
  call, then settle in a second one (`startAttempt` → scanner → `settle`).
- **No wait on user input or on a timer.**
- When a write outside the database (the bucket) and a row must agree, order them so that a
  failure leaves a recoverable state, and log the gap as debt if one remains
  ([`docs/tech-debt/photo-orpheline-apres-vignette.md`](../../../docs/tech-debt/photo-orpheline-apres-vignette.md)).

## Enforced

Review, and the adapter specs that run against the real Postgres of `docker compose`
([`tdd.md`](../tdd.md)): a race is proven with concurrent calls against the real database, not
against a double.
