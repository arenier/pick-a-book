import {
  bookDetailsOf,
  BookReconciliation,
  CatalogRecordId,
  type AttemptResult,
  type BookDetailsReaderPort,
  type CatalogRecord,
} from '@pick-a-book/bibliography-domain';
import { ok, unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import {
  InMemoryBookReconciliationRepository,
  InMemoryFullRecordRepository,
  ScriptedBibliographicCatalog,
} from '../testing/index.js';
import { GetBookDetailsUseCase } from './get-book-details.use-case.js';
import { MAX_CATALOG_REQUESTS, RequestSlots } from './request-slots.js';
import { aBookRef, anAttempt, attemptResults, kindOf, SCAN } from './testing/attempt-fixtures.js';

const books = [{ position: 0, title: 'La Peste', author: 'Albert Camus' }];

/** Tells which record it was given: the reading itself is the adapter's, with its own specs. */
const reader: BookDetailsReaderPort = {
  read: (record: CatalogRecord) =>
    bookDetailsOf({
      recordUrl: `https://catalogue.test/${record.id.value}`,
      summary: { text: `Read in ${record.id.value}` },
      edition: {},
    }),
};

const over = (
  repository: Pick<InMemoryBookReconciliationRepository, 'findByScan' | 'saveAttempt'>,
) =>
  new GetBookDetailsUseCase(
    repository,
    reader,
    new ScriptedBibliographicCatalog(),
    new InMemoryFullRecordRepository(),
    new RequestSlots(MAX_CATALOG_REQUESTS),
  );

async function aShelfWith(result?: AttemptResult) {
  const repository = new InMemoryBookReconciliationRepository();
  if (result !== undefined) {
    await repository.saveAttempt(anAttempt(result));
  }
  return repository;
}

describe('GetBookDetailsUseCase, for a confirmed book', () => {
  it('answers what its record says', async () => {
    const useCase = over(await aShelfWith(attemptResults.confirmed));

    const details = await useCase.execute({ scanRef: SCAN, books, position: 0 });

    expect(details).toStrictEqual(
      ok({
        isComplete: true,
        recordUrl: 'https://catalogue.test/ark:/1',
        summary: { text: 'Read in ark:/1' },
        edition: {},
      }),
    );
  });

  it('answers the record the user chose among the candidates', async () => {
    const decided = BookReconciliation.rebuild({
      bookRef: aBookRef(),
      attempts: [anAttempt(attemptResults.ambiguous)],
      decision: { kind: 'chosen', recordId: unwrap(CatalogRecordId.of('ark:/2')) },
    });
    const useCase = over({ findByScan: async () => [decided], saveAttempt: async () => ok() });

    const details = unwrap(await useCase.execute({ scanRef: SCAN, books, position: 0 }));

    expect(details.recordUrl).toBe('https://catalogue.test/ark:/2');
  });
});

describe('GetBookDetailsUseCase, for a book it has no details of', () => {
  it.each([
    ['ambiguous', attemptResults.ambiguous],
    ['not found', attemptResults.not_found],
    ['not verified', attemptResults.not_verified],
    ['never searched', undefined],
  ])('refuses a book that is %s', async (_status, result) => {
    const useCase = over(await aShelfWith(result));

    expect(kindOf(await useCase.execute({ scanRef: SCAN, books, position: 0 }))).toBe(
      'book-not-confirmed',
    );
  });

  it('refuses a position the shelf does not have', async () => {
    const useCase = over(await aShelfWith(attemptResults.confirmed));

    expect(kindOf(await useCase.execute({ scanRef: SCAN, books, position: 1 }))).toBe(
      'book-reconciliation-not-found',
    );
  });
});
