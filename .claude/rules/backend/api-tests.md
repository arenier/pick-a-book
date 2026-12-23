---
paths:
  - "apps/api/**"
  - "libs/*/domain/**"
  - "libs/*/application/**"
  - "libs/*/infrastructure/**"
---

# Testing the API — each behaviour at the lowest layer that can show it

**Rule.** A behaviour is tested once, at the lowest layer where it is observable in isolation, and
each layer is tested with what is real at that layer. Systematic TDD applies ([`tdd.md`](../tdd.md));
how to write a spec is in [`tests.md`](../tests.md).

## Which layer proves what

| Layer | Proves | With |
|---|---|---|
| `domain` | invariants of value objects and entities, verdicts, policies | nothing: pure functions and classes |
| `application` | the orchestration of a use case: what it asks the ports, what it returns, which `Err` | the in-memory doubles of `testing/`, which carry the adapters' rules |
| `infrastructure` | that the adapter keeps the port's promise against the real technology | the Postgres and bucket emulator of `docker compose`; recorded responses for paid providers |
| `apps/api` HTTP specs | the HTTP contract: status, body, headers, refusals, limits | real HTTP on an ephemeral port (`testing/running-api.ts`), doubles behind the ports |
| `apps/api` module specs | the wiring of the production module: what it registers, what it closes | the module itself, or the assembled `AppModule`; the HTTP harness registers the controller directly and proves none of it. Today `database.module.spec.ts` proves the migrations order and the shutdown, `bibliography.module.spec.ts` and `recognition.module.spec.ts` prove what each context exports, and `throttling.http.spec.ts`, on `AppModule`, proves indirectly that the controller is registered (an unregistered route answers 404, not the expected 429) |
| `apps/api` config and factories | that each configuration value binds the right adapter, that a missing variable fails startup | the factory and `environment.ts` specs |

- **Do not re-prove a lower layer from a higher one**: an HTTP spec does not enumerate every invalid
  title, the value object's spec does. The HTTP spec proves that *a* refusal of the domain becomes a
  `400`.
- **No `supertest`, no calling controller methods directly** to prove a contract: the HTTP specs
  send real requests with `fetch` to the app listening on port 0, as a browser would.

## The outer loop

- **A slice of a spec starts with one HTTP spec per scenario, written first and red** (the route
  answers `404` or the wrong body). The slice is done when it is green, with the inner loop
  (domain, application, adapter) having driven the code in between.
- **Every refusal of the scenario is a case**: missing field, size over the limit, cap reached,
  unknown id. A refusal case also asserts that **nothing was written** — no row, no object in the
  bucket, no attempt consumed.

## Doubles and recorded responses

- **A double is a class that implements the port** (`testing/` of the application lib, or of
  `apps/api` for the storage), never `vi.mock` ([`tests.md`](../tests.md)).
- **A paid provider is never called in CI**: its adapter replays recorded responses whose
  provenance is written down ([`adapters.md`](adapters.md)). A live comparison is `yarn bench`,
  manual.
- **An adapter spec that needs Postgres or the bucket fails without them** — it does not skip.
  Start `docker compose up db bucket`.

## A test earns its green

Break the guarded line — remove the cap check, invert the condition — and see the spec fail for
that reason before trusting it ([`tests.md`](../tests.md)).
