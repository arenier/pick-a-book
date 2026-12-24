import { describe, expect, it } from 'vitest';

import { BookAlreadyReconciled } from './book-already-reconciled.error.js';
import { BookNotConfirmed } from './book-not-confirmed.error.js';
import { BookNotAmbiguous } from './book-not-ambiguous.error.js';
import { BookReconciliationNotFound } from './book-reconciliation-not-found.error.js';
import { ComplementUnavailable } from './complement-unavailable.error.js';
import { CatalogUnavailable } from './catalog-unavailable.error.js';
import { UnknownCandidate } from './unknown-candidate.error.js';

describe('the errors of the bibliography context', () => {
  // The HTTP translation switches on `kind`: each one must be its own literal.
  it.each([
    [new CatalogUnavailable('unavailable'), 'catalog-unavailable'],
    [new ComplementUnavailable('quota'), 'complement-unavailable'],
    [new BookAlreadyReconciled(), 'book-already-reconciled'],
    [new BookNotAmbiguous(), 'book-not-ambiguous'],
    [new BookNotConfirmed(), 'book-not-confirmed'],
    [new UnknownCandidate('ark:/12148/cb1'), 'unknown-candidate'],
    [new BookReconciliationNotFound(), 'book-reconciliation-not-found'],
  ])('tells %s apart by its kind', (error, kind) => {
    expect(error.kind).toBe(kind);
  });

  // A catalogue that answered off-contract is never retried; one that did not answer is.
  it.each(['unavailable', 'invalid_response'] as const)(
    'says why the catalogue failed: %s',
    (cause) => {
      expect(new CatalogUnavailable(cause).cause).toBe(cause);
    },
  );
});
