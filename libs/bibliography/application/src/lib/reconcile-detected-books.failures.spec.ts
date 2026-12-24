import type { ReconciliationAttempt } from '@pick-a-book/bibliography-domain';
import { describe, expect, it, vi } from 'vitest';

import {
  InMemoryBookReconciliationRepository,
  ScriptedBibliographicCatalog,
} from '../testing/index.js';
import { SCAN } from './testing/attempt-fixtures.js';
import { RequestSlots } from './request-slots.js';
import {
  aCatalogRecord,
  aReconciliation,
  onFakeTimers,
  reconcile,
  statusesOf,
  summariesOf,
} from './testing/reconciling.js';

const PESTE = { position: 0, title: 'La Peste', author: 'Albert Camus' };
const TITLE_AND_AUTHOR = { title: 'La Peste', author: 'Albert Camus' };
const silent = (title: string) => ({ title, author: 'Auteur' });
const laPeste = aCatalogRecord('ark:/12148/cbpeste', 'La peste', ['Camus, Albert']);

describe('ReconcileDetectedBooksUseCase, a catalogue that fails (FR-008)', () => {
  it('makes the book « non vérifié » when the catalogue fails twice, and goes no further', async () => {
    const catalog = new ScriptedBibliographicCatalog().fails(TITLE_AND_AUTHOR, 'unavailable');
    const { useCase, repository } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['not_verified']);
    expect(catalog.queries).toHaveLength(2);
    expect(summariesOf(repository)).toStrictEqual([{ position: 0, notVerified: 'unavailable' }]);
  });

  it('confirms the book when the catalogue answers the second try', async () => {
    const catalog = new ScriptedBibliographicCatalog()
      .fails(TITLE_AND_AUTHOR, 'unavailable')
      .answers(TITLE_AND_AUTHOR, [laPeste]);
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
  });

  it('keeps the cause of an answer that did not prove itself, asked once', async () => {
    const catalog = new ScriptedBibliographicCatalog().fails(TITLE_AND_AUTHOR, 'invalid_response');
    const { useCase, repository } = aReconciliation({ catalog });

    await reconcile(useCase, [PESTE]);

    expect(catalog.queries).toHaveLength(1);
    expect(summariesOf(repository)).toStrictEqual([
      { position: 0, notVerified: 'invalid_response' },
    ]);
  });

  it('never finds a book not found when a later step of the cascade failed', async () => {
    const catalog = new ScriptedBibliographicCatalog().fails(
      { author: 'Albert Camus' },
      'unavailable',
    );
    const { useCase } = aReconciliation({ catalog });

    const reconciliation = await reconcile(useCase, [PESTE]);

    expect(statusesOf(reconciliation)).toStrictEqual(['not_verified']);
  });
});

describe('ReconcileDetectedBooksUseCase, a catalogue that does not answer in time (research.md §7)', () => {
  onFakeTimers();

  it('makes the book « non vérifié » for a timeout when a request outlasts 8 s', async () => {
    const catalog = new ScriptedBibliographicCatalog().staysSilent(TITLE_AND_AUTHOR);
    const { useCase, repository } = aReconciliation({ catalog });

    const pending = useCase.execute({ scanRef: SCAN, books: [PESTE] });
    await vi.runAllTimersAsync();
    await pending;

    expect(summariesOf(repository)).toStrictEqual([{ position: 0, notVerified: 'timeout' }]);
  });
});

describe('ReconcileDetectedBooksUseCase, the books past the deadline (research.md §7)', () => {
  onFakeTimers();

  it('asks nothing for the books the deadline left, and makes them « non vérifié » for a timeout', async () => {
    const catalog = new ScriptedBibliographicCatalog()
      .staysSilent(silent('Un'))
      .staysSilent(silent('Deux'))
      .staysSilent(silent('Trois'));
    const { useCase, repository } = aReconciliation({
      catalog,
      limits: {
        requestTimeoutMs: 8000,
        retriesOnUnavailable: 1,
        deadlineMs: 18_000,
      },
      slots: new RequestSlots(1),
    });
    const books = ['Un', 'Deux', 'Trois', 'Quatre'].map((title, position) => ({
      position,
      title,
      author: 'Auteur',
    }));

    const pending = useCase.execute({ scanRef: SCAN, books });
    await vi.runAllTimersAsync();
    await pending;

    expect(catalog.callsFor(silent('Quatre'))).toBe(0);
    expect(summariesOf(repository).find((summary) => summary.position === 3)).toStrictEqual({
      position: 3,
      notVerified: 'timeout',
    });
  });
});

/** Refuses the attempt of the first book, as a database that is down would. */
class FailingRepository extends InMemoryBookReconciliationRepository {
  override async saveAttempt(attempt: ReconciliationAttempt) {
    if (attempt.bookRef.position === 0) {
      throw new Error('the database is down');
    }
    return super.saveAttempt(attempt);
  }
}

describe('ReconcileDetectedBooksUseCase, a storage that refuses a write', () => {
  onFakeTimers();

  it('fails, and records nothing more for the books still searched', async () => {
    const catalog = new ScriptedBibliographicCatalog()
      .answers(TITLE_AND_AUTHOR, [laPeste])
      .staysSilent(silent('Deux'));
    const repository = new FailingRepository();
    const { useCase } = aReconciliation({ catalog, repository });

    const failure = reconcile(useCase, [
      PESTE,
      { position: 1, title: 'Deux', author: 'Auteur' },
    ]).catch((error: unknown) => error);
    await vi.runAllTimersAsync();

    await expect(failure).resolves.toStrictEqual(new Error('the database is down'));
    expect(catalog.queries).toHaveLength(2);
    expect(repository.attempts).toStrictEqual([]);
  });
});
