import { describe, expect, it, vi } from 'vitest';

import {
  InMemoryBookReconciliationRepository,
  ScriptedBibliographicCatalog,
} from '../testing/index.js';
import { aBookRef, anAttempt, attemptResults, kindOf, SCAN } from './testing/attempt-fixtures.js';
import {
  aCatalogRecord,
  aReconciliation,
  onFakeTimers,
  reconcile,
  statusesOf,
} from './testing/reconciling.js';

const laPeste = aCatalogRecord('ark:/12148/cbpeste', 'La peste', ['Camus, Albert']);
const PESTE = { position: 0, title: 'La Peste', author: 'Albert Camus' };
const TITLE_AND_AUTHOR = { title: 'La Peste', author: 'Albert Camus' };

describe('ReconcileDetectedBooksUseCase, the shelf it answers', () => {
  it('answers every book in shelf order', async () => {
    const { useCase } = aReconciliation();

    const reconciliation = await reconcile(useCase, [
      { position: 2, title: 'Trois' },
      { position: 0, title: 'Un' },
      { position: 1, title: 'Deux' },
    ]);

    expect(reconciliation.books.map((book) => book.position)).toStrictEqual([0, 1, 2]);
  });

  it('answers an empty shelf with no book', async () => {
    const { useCase, catalog } = aReconciliation();

    await expect(useCase.execute({ scanRef: SCAN, books: [] })).resolves.toStrictEqual({
      ok: true,
      value: { books: [] },
    });
    expect(catalog.queries).toHaveLength(0);
  });

  it('refuses a scan reference that is not a UUID', async () => {
    const { useCase } = aReconciliation();

    const result = await useCase.execute({ scanRef: 'not-a-uuid', books: [PESTE] });

    expect(kindOf(result)).toBe('invalid-value');
  });
});

describe('ReconcileDetectedBooksUseCase, the books already tried (FR-014)', () => {
  it('asks nothing for a book the catalogue already judged', async () => {
    const repository = new InMemoryBookReconciliationRepository();
    await repository.saveAttempt(anAttempt(attemptResults.confirmed, aBookRef(0)));
    const { useCase, catalog } = aReconciliation({ repository });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(catalog.queries).toHaveLength(0);
  });

  it('searches again a book the catalogue could not judge', async () => {
    const repository = new InMemoryBookReconciliationRepository();
    await repository.saveAttempt(anAttempt(attemptResults.not_verified, aBookRef(0)));
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [laPeste]);
    const { useCase } = aReconciliation({ catalog, repository });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(repository.attempts).toHaveLength(2);
  });

  it('answers the state the other run kept when two runs reconcile the same shelf', async () => {
    // The first run finds the book at once; the second, told nothing, settles it later.
    const catalog = new ScriptedBibliographicCatalog()
      .answers(TITLE_AND_AUTHOR, [laPeste])
      .answers(TITLE_AND_AUTHOR, []);
    const { useCase, repository } = aReconciliation({ catalog });

    const [first, second] = await Promise.all([
      reconcile(useCase, [PESTE]),
      reconcile(useCase, [PESTE]),
    ]);

    expect(statusesOf(first)).toStrictEqual(['confirmed']);
    expect(second).toStrictEqual(first);
    expect(repository.attempts).toHaveLength(1);
  });
});

/**
 * 21 books found on title and author, 9 on the author alone: 39 requests, 1.3 per book, each
 * answered in 1.5 s — the measures of research.md §7, rounded up.
 */
function aShelfOfThirty() {
  const catalog = new ScriptedBibliographicCatalog({ latencyMs: 1500 });
  const books = Array.from({ length: 30 }, (_, position) => ({
    position,
    // In one word: a number of its own would read as a volume, and be asked twice.
    title: `Livre${position}`,
    author: `Auteur ${position}`,
  }));
  for (const book of books) {
    const record = aCatalogRecord(`ark:/12148/cb${book.position}`, book.title, [book.author]);
    const terms =
      book.position < 21 ? { title: book.title, author: book.author } : { author: book.author };
    catalog.answers(terms, [record]);
  }
  return { catalog, books };
}

describe('ReconcileDetectedBooksUseCase, thirty books within the deadline (SC-003)', () => {
  onFakeTimers();

  it('settles every book without a timeout', async () => {
    const { catalog, books } = aShelfOfThirty();
    const { useCase } = aReconciliation({ catalog });

    const pending = reconcile(useCase, books);
    await vi.runAllTimersAsync();
    const reconciliation = await pending;

    expect(new Set(statusesOf(reconciliation))).toStrictEqual(new Set(['confirmed']));
    expect(catalog.queries).toHaveLength(39);
    expect(catalog.maxInFlight).toBe(4);
  });
});
