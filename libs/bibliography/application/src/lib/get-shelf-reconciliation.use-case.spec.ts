import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { InMemoryBookReconciliationRepository } from '../testing/index.js';
import { GetShelfReconciliationUseCase } from './get-shelf-reconciliation.use-case.js';
import { aBookRef, anAttempt, attemptResults, kindOf, SCAN } from './testing/attempt-fixtures.js';

const books = [
  { position: 1, title: 'La Place', author: 'Annie Ernaux' },
  { position: 0, title: 'La Peste', author: 'Albert Camus' },
];

async function aRepositoryWith(...attempts: Parameters<typeof anAttempt>[]) {
  const repository = new InMemoryBookReconciliationRepository();
  await Promise.all(attempts.map(async (args) => repository.saveAttempt(anAttempt(...args))));
  return repository;
}

describe('GetShelfReconciliationUseCase, the kept state', () => {
  it('answers the kept state of each book, in shelf order', async () => {
    const repository = await aRepositoryWith([attemptResults.not_found, aBookRef(1)]);
    const useCase = new GetShelfReconciliationUseCase(repository);

    const result = await useCase.execute({ scanRef: SCAN, books });

    expect(result).toStrictEqual({
      ok: true,
      value: {
        books: [
          {
            position: 0,
            read: { title: 'La Peste', author: 'Albert Camus' },
            status: 'pending',
          },
          {
            position: 1,
            read: { title: 'La Place', author: 'Annie Ernaux' },
            status: 'not_found',
          },
        ],
      },
    });
  });

  it('answers the status of a book from its last attempt', async () => {
    const repository = await aRepositoryWith([attemptResults.not_verified, aBookRef(0)]);
    await repository.saveAttempt(anAttempt(attemptResults.ambiguous, aBookRef(0)));
    const useCase = new GetShelfReconciliationUseCase(repository);

    const result = await useCase.execute({
      scanRef: SCAN,
      books: [{ position: 0, title: 'La Peste', author: 'Albert Camus' }],
    });

    expect(unwrap(result).books.map((book) => book.status)).toStrictEqual(['ambiguous']);
  });
});

describe('GetShelfReconciliationUseCase, the shelves it does not read', () => {
  it('answers an empty shelf with no book', async () => {
    const useCase = new GetShelfReconciliationUseCase(new InMemoryBookReconciliationRepository());

    await expect(useCase.execute({ scanRef: SCAN, books: [] })).resolves.toStrictEqual({
      ok: true,
      value: { books: [] },
    });
  });

  it('refuses a scan reference that is not a UUID', async () => {
    const useCase = new GetShelfReconciliationUseCase(new InMemoryBookReconciliationRepository());

    const result = await useCase.execute({ scanRef: 'not-a-uuid', books });

    expect(kindOf(result)).toBe('invalid-value');
  });
});
