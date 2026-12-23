import { describe, expect, it, vi } from 'vitest';

import { ScriptedAuthorities, ScriptedBibliographicCatalog } from '../testing/index.js';
import { DEFAULT_RECONCILIATION_LIMITS } from './run-with-limits.js';
import { SCAN } from './testing/attempt-fixtures.js';
import {
  aCatalogRecord,
  aReconciliation,
  onFakeTimers,
  reconcile,
  statusesOf,
  summariesOf,
} from './testing/reconciling.js';

const ASWANY_AUTHORITY = 'ark:/12148/cb13516416d';
const YACOUBIAN = { position: 0, title: "L'Immeuble Yacoubian", author: 'Alaa El Aswany' };
const TITLE_AND_AUTHOR = { title: "L'Immeuble Yacoubian", author: 'Alaa El Aswany' };
const yacoubian = aCatalogRecord('ark:/12148/cbyacoubian', "L'immeuble Yacoubian", [
  { name: 'Aswānī, ʿAlāʾ al-', authorityId: ASWANY_AUTHORITY },
]);

describe('ReconcileDetectedBooksUseCase, the rejected forms of an author (research.md §5.4)', () => {
  it('confirms a record whose author answers by a rejected form of its authority', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [yacoubian]);
    const authorities = new ScriptedAuthorities().knows(ASWANY_AUTHORITY, ['Aswany, Alaa el-']);
    const { useCase } = aReconciliation({ catalog, authorities });

    const reconciliation = await reconcile(useCase, [YACOUBIAN]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
    expect(catalog.queries).toHaveLength(1);
  });

  it('asks no authority when the author read matches the record', async () => {
    const camus = 'ark:/12148/cb11894767w';
    const laPeste = aCatalogRecord('ark:/12148/cbpeste', 'La peste', [
      { name: 'Camus, Albert', authorityId: camus },
    ]);
    const catalog = new ScriptedBibliographicCatalog().answers(
      { title: 'La Peste', author: 'Albert Camus' },
      [laPeste],
    );
    const authorities = new ScriptedAuthorities();
    const { useCase } = aReconciliation({ catalog, authorities });

    await reconcile(useCase, [{ position: 0, title: 'La Peste', author: 'Albert Camus' }]);

    expect(authorities.callsFor(camus)).toBe(0);
  });
});

describe('ReconcileDetectedBooksUseCase, an authority asked once', () => {
  it('asks an authority once for all the books of the shelf', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [yacoubian]);
    const authorities = new ScriptedAuthorities().knows(ASWANY_AUTHORITY, ['Aswany, Alaa el-']);
    const { useCase } = aReconciliation({ catalog, authorities });

    await reconcile(useCase, [YACOUBIAN, { ...YACOUBIAN, position: 1 }]);

    expect(authorities.callsFor(ASWANY_AUTHORITY)).toBe(1);
  });

  it('asks a failed authority once for all the steps of the cascade', async () => {
    const catalog = new ScriptedBibliographicCatalog()
      .answers(TITLE_AND_AUTHOR, [yacoubian])
      .answers({ title: "L'Immeuble Yacoubian" }, [yacoubian]);
    const authorities = new ScriptedAuthorities().fails(ASWANY_AUTHORITY, 'invalid_response');
    const { useCase } = aReconciliation({ catalog, authorities });

    await reconcile(useCase, [YACOUBIAN]);

    expect(authorities.callsFor(ASWANY_AUTHORITY)).toBe(1);
  });
});

const failingWith = (cause: 'unavailable' | 'invalid_response') =>
  new ScriptedAuthorities().fails(ASWANY_AUTHORITY, cause);

describe('ReconcileDetectedBooksUseCase, an authority that fails (FR-008)', () => {
  it.each(['unavailable', 'invalid_response'] as const)(
    'makes a book nothing else finds « non vérifié », with the cause %s',
    async (cause) => {
      const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [yacoubian]);
      const { useCase, repository } = aReconciliation({ catalog, authorities: failingWith(cause) });

      const reconciliation = await reconcile(useCase, [YACOUBIAN]);

      expect(statusesOf(reconciliation)).toStrictEqual(['not_verified']);
      expect(summariesOf(repository)).toStrictEqual([{ position: 0, notVerified: cause }]);
    },
  );

  it('confirms the book on a later run, once the authority answers', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [yacoubian]);
    const authorities = failingWith('invalid_response');
    const { useCase } = aReconciliation({ catalog, authorities });
    await reconcile(useCase, [YACOUBIAN]);
    authorities.knows(ASWANY_AUTHORITY, ['Aswany, Alaa el-']);

    const reconciliation = await reconcile(useCase, [YACOUBIAN]);

    expect(statusesOf(reconciliation)).toStrictEqual(['confirmed']);
  });
});

describe('ReconcileDetectedBooksUseCase, a verdict no failed authority can change', () => {
  it('is kept when a later step finds the book', async () => {
    const readable = aCatalogRecord('ark:/12148/cbreadable', "L'immeuble Yacoubian", [
      'El Aswany, Alaa',
    ]);
    const catalog = new ScriptedBibliographicCatalog()
      .answers(TITLE_AND_AUTHOR, [yacoubian])
      .answers({ title: "L'Immeuble Yacoubian" }, [readable]);
    const { useCase, repository } = aReconciliation({
      catalog,
      authorities: failingWith('unavailable'),
    });

    await reconcile(useCase, [YACOUBIAN]);

    expect(summariesOf(repository)).toMatchObject([
      { position: 0, verdict: 'confirmed', step: 'title_only' },
    ]);
  });

  it('is « non trouvé » when every authority answered and none knows the author', async () => {
    const catalog = new ScriptedBibliographicCatalog().answers(TITLE_AND_AUTHOR, [yacoubian]);
    const authorities = new ScriptedAuthorities().knows(ASWANY_AUTHORITY, ['Un Autre']);
    const { useCase } = aReconciliation({ catalog, authorities });

    const reconciliation = await reconcile(useCase, [YACOUBIAN]);

    expect(statusesOf(reconciliation)).toStrictEqual(['not_found']);
  });
});

describe('ReconcileDetectedBooksUseCase, an authority that does not answer in time', () => {
  onFakeTimers();

  // The record comes with the last step only: no later request reveals the deadline.
  const reconcileWith = async (deadlineMs: number) => {
    const catalog = new ScriptedBibliographicCatalog().answers({ title: "L'Immeuble Yacoubian" }, [
      yacoubian,
    ]);
    const authorities = new ScriptedAuthorities().staysSilent(ASWANY_AUTHORITY);
    const { useCase, repository } = aReconciliation({
      catalog,
      authorities,
      limits: { ...DEFAULT_RECONCILIATION_LIMITS, requestTimeoutMs: 8000, deadlineMs },
    });

    const pending = useCase.execute({ scanRef: SCAN, books: [YACOUBIAN] });
    await vi.runAllTimersAsync();
    await pending;
    return summariesOf(repository);
  };

  it('makes the book « non vérifié » when the deadline cuts the check short (research.md §7)', async () => {
    await expect(reconcileWith(5000)).resolves.toStrictEqual([
      { position: 0, notVerified: 'timeout' },
    ]);
  });

  it('makes the book « non vérifié » when only the request ran out of time (research.md §5.4)', async () => {
    await expect(reconcileWith(18_000)).resolves.toStrictEqual([
      { position: 0, notVerified: 'timeout' },
    ]);
  });
});
