import type { Result } from '@pick-a-book/shared-result';
import { describe, expect, expectTypeOf, it } from 'vitest';

import { AUTHORITY_PORT, type AuthorityPort } from './authority.port.js';
import {
  BIBLIOGRAPHIC_CATALOG_PORT,
  type BibliographicCatalogPort,
  type CatalogPage,
} from './bibliographic-catalog.port.js';
import { BOOK_COMPLEMENT_PORT } from './book-complement.port.js';
import { BOOK_DETAILS_READER_PORT } from './book-details-reader.port.js';
import type { BookAlreadyReconciled } from './book-already-reconciled.error.js';
import {
  BOOK_RECONCILIATION_REPOSITORY_PORT,
  type BookReconciliationRepositoryPort,
} from './book-reconciliation-repository.port.js';
import { FULL_RECORD_REPOSITORY_PORT } from './full-record-repository.port.js';
import type { CatalogUnavailable } from './catalog-unavailable.error.js';

describe('the ports of the bibliography context', () => {
  // The domain depends on no container: apps/api binds each token to its adapter.
  it('are injected by plain string tokens, one each', () => {
    expect(
      new Set([
        BIBLIOGRAPHIC_CATALOG_PORT,
        AUTHORITY_PORT,
        BOOK_RECONCILIATION_REPOSITORY_PORT,
        BOOK_DETAILS_READER_PORT,
        FULL_RECORD_REPOSITORY_PORT,
        BOOK_COMPLEMENT_PORT,
      ]).size,
    ).toBe(6);
    expectTypeOf(BIBLIOGRAPHIC_CATALOG_PORT).toBeString();
  });

  // A catalogue that fails is a value, never a rejected promise (ADR 0013).
  it('declare the failures they return', () => {
    expectTypeOf<ReturnType<BibliographicCatalogPort['search']>>().toEqualTypeOf<
      Promise<Result<CatalogPage, CatalogUnavailable>>
    >();
    expectTypeOf<ReturnType<AuthorityPort['rejectedForms']>>().toEqualTypeOf<
      Promise<Result<readonly string[], CatalogUnavailable>>
    >();
    expectTypeOf<ReturnType<BookReconciliationRepositoryPort['saveAttempt']>>().toEqualTypeOf<
      Promise<Result<void, BookAlreadyReconciled>>
    >();
  });
});
