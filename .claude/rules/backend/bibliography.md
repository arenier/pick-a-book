---
paths:
  - "libs/bibliography/**"
---

# The `bibliography` context: reconcile and enrich

Why: [ADR 0014](../../../docs/adr/0014-referentiel-bibliographique-bnf.md) (referential, matching,
enrichment), [ADR 0005](../../../docs/adr/0005-reconnaissance-livres-photo-etagere.md)
(reconciliation is the anti-hallucination net),
[ADR 0013](../../../docs/adr/0013-politique-d-erreur-result-aux-frontieres.md) (expected
failures). The settings (thresholds, margin, result pages, order of the cascade) live in the
reconciliation spec, not here.

## The BnF decides, the complements complete

- **Only the BnF decides the reconciliation.** No other source creates, changes or confirms a
  status (confirmed, ambiguous, not found, unverified).
- **The call to the BnF is critical.** It has a deadline and retries, bounded by the budget of the
  reconciliation spec. Its failure is an `Err` of the search port, which gives **unverified**,
  never **not found**.
- **A complement call (Google Books…) is tolerated.** It goes through an enrichment port distinct
  from the search port. It is called only after the verdict, for confirmed books only, with a short
  deadline and no retry within the request. Its failure is an `Err` that marks the enrichment
  **incomplete**, and the book stays confirmed.
- **On a shared field, the BnF wins.** A complement fills only an empty field, and each field keeps
  its source, for attribution on display.

## Matching

- **The query cascade lives in `application`.** The adapter runs one query at a time and never
  decides to stop.
- **The verdict and the grouping by work are `domain` rules.** Never group by the referential's
  work identifier.
- **Compare with `libs/shared/text-match`**, on both sides, without reimplementing normalisation.
- **Before discarding a record whose title matches but not the author**, compare the read author
  with the rejected forms of the BnF authority record of its authors. The call is made only in
  that case, and it is cached. An authority that did not answer leaves a book nothing else finds
  **unverified**, never **not found**.
- **A number tells two titles apart**, and a read volume mention is compared with the record's
  number.
- **The VLM's confidence never enters the verdict.**

## Scores and storage

- **The reconciliation score is computed by `domain`.** It stays apart from the VLM's confidence:
  no field, no computation merges the two. A complement does not enter it.
- **A confirmation without a read author has a lower score** than a confirmation where the author
  matches: a title alone is weak evidence. The status does not change.
- **The enrichment state is kept per source** (succeeded, failed, no result), without touching the
  reconciliation score.
- **The result of each call is stored**: what is kept, the source, the identifier (ARK, Google
  Books volume), the consultation date and the call's status. For an ambiguous book, the
  candidates are stored too.
- **A book already reconciled calls no source** for the history or display. Only an incomplete
  enrichment, or an unverified reconciliation, is replayed.

## With the sources

- **At most 4 parallel requests to the BnF**, and a `User-Agent` that identifies the project,
  without personal data.
- **The Google Books key is a configuration secret**, validated at startup
  ([`adapters.md`](adapters.md)). It never appears in the repo nor in the logs.
- **Adapters are tested on recorded responses**, BnF and Google Books alike, with their provenance
  ([`tdd.md`](../tdd.md)). The starting cases are listed in ADR 0014.

## Don't

- Confirm a book because Google Books finds it while the BnF does not.
- Put "not found" on a book whose BnF call failed.
- Fail a reconciliation, or exceed the deadline of the reconciliation spec, because of a
  complement.
- Add or average the VLM's confidence and the reconciliation score.
