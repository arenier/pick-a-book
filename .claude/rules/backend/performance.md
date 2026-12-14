---
paths:
  - "apps/api/**"
  - "libs/*/application/**"
  - "libs/*/infrastructure/**"
---

# Performance — one query per set, bounded fan-out

**Rule.** The cost of a request does not grow with the number of items it handles: a set is read
in one query, and side effects per item run with a bounded concurrency. Cloud Run bills by request
time, and a provider bills or throttles by call.

## Reading

- **Read the work-set in one indexed query** (`WHERE id = ANY($1)`, `inArray`), never one query
  per item inside a loop, a `map` or a `Promise.all`.
- **A list is paginated by keyset**, on an indexed, stable order (`createdAt, id`), with `limit + 1`
  to know whether a next page exists — as the history does
  (`drizzle-shelf-scan-repository.adapter.ts`). Never `OFFSET` on a growing table.
- **A page has a maximum size, enforced by the use case** (20 by default, 50 at most for the
  history): a request never chooses an unbounded read ([`controllers.md`](controllers.md)).
- **What a request computes once, it computes before the loop**: a policy, a time zone, a lookup
  table.

## Calling out

- **Calls per item to an external service run with a bounded concurrency**, never an unbounded
  `Promise.all` over a list: 4 parallel requests at most to the BnF
  ([`bibliography.md`](bibliography.md)). Use a small limiter, tested, rather than letting the size
  of the input decide.
- **Every external call has a deadline**, set in the adapter, with a default and an override by
  configuration ([`adapters.md`](adapters.md)). A call without one is debt
  ([`docs/tech-debt/analyses-sans-delai.md`](../../../docs/tech-debt/analyses-sans-delai.md)).
- **A result already obtained is not fetched again**: what a provider answered is stored, and the
  history or the display reads the store ([`bibliography.md`](bibliography.md)).
- **No network call inside a transaction** ([`transactions.md`](transactions.md)).

## Enforced

Review only. A loop that issues a query, or a `Promise.all` over a list of external calls that no
limiter bounds, is a finding in review.
