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
  from the search port. It is called only for a confirmed book, when the user opens it, with a short
  deadline and no retry within the request. Its failure is an `Err` that leaves its block out, and
  the book stays confirmed.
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
- **The state of the BnF enrichment is kept** (complete or not), without touching the reconciliation
  score.
- **The result of each BnF call is stored**: what is kept, the source, the ARK, the consultation
  date and the call's status. For an ambiguous book, the candidates are stored too.
- **Nothing Google Books returns is ever stored**, its volume identifier included: not in the
  database, a cache, a log or a recorded fixture. Its terms forbid permanent copies
  ([spec 004](../../../specs/004-bibliographic-enrichment/spec.md), FR-011).
- **Displaying a book already reconciled does not call the BnF.** Only an incomplete enrichment, or
  an unverified reconciliation, is replayed. Google Books is asked when the user
  opens a confirmed book whose record lacks a summary, and at no other time.

## Books the user imports (spec 006)

Why: [ADR 0019](../../../docs/adr/0019-demander-a-la-bnf-les-livres-importes.md).

- **Asked by ISBN alone**, both its forms (13 then 10 digits), never by title or author.
- **It is not a reconciliation**: no status, no cascade. A tolerated call: without an answer, the book keeps the data of
  the export.
- **Nothing of it is stored here**, neither the ISBN asked nor the answer: `curation` keeps it with the book. The
  exception to « the result of each BnF call is stored ».
- It yields to a reconciliation in progress, within the same 4 parallel requests.

## With the sources

- **At most 4 parallel requests to the BnF**, and a `User-Agent` that identifies the project,
  without personal data.
- **The Google Books key is a configuration secret**, validated at startup
  ([`adapters.md`](adapters.md)). It never appears in the repo nor in the logs.
- **Adapters are tested on recorded responses**, with their provenance ([`tdd.md`](../tdd.md)). Those
  of Google Books are written by hand, with invented content: the repo is public. The
  starting cases are listed in ADR 0014.

## Don't

- Confirm a book because Google Books finds it while the BnF does not.
- Put "not found" on a book whose BnF call failed.
- Fail a reconciliation, or exceed the deadline of the reconciliation spec, because of a
  complement.
- Add or average the VLM's confidence and the reconciliation score.
