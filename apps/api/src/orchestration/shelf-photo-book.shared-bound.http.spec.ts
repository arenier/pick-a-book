import { InMemoryFullRecordRepository } from '@pick-a-book/bibliography-application/testing';
import type { CatalogRecordId } from '@pick-a-book/bibliography-domain';
import { describe, expect, it, vi } from 'vitest';

import { CatalogHoldingSearches } from './testing/catalog-holding-searches';
import { aRunningReconciliation } from './testing/running-reconciliation';

/** Tells when a card has looked for its full record: its request to the catalogue comes next. */
class WatchedFullRecords extends InMemoryFullRecordRepository {
  lookups = 0;

  override async find(id: CatalogRecordId) {
    this.lookups += 1;
    return super.find(id); // oxlint-disable-line unicorn/no-array-callback-reference -- a port's `find`, not an array's
  }
}

// ADR 0014: four requests at once to the BnF, whoever launches them.
describe('GET /shelf-photos/:id/books/:position/details, during a reconciliation', () => {
  const catalog = new CatalogHoldingSearches();
  const fullRecords = new WatchedFullRecords();
  const api = aRunningReconciliation({ catalog, fullRecords });

  it('waits for one of the four requests the reconciliation holds', async () => {
    const reconciled = await api.upload();
    await api.scan(reconciled);
    await api.reconcile(reconciled);
    const other = await api.upload();
    await api.scan(other);

    catalog.hold();
    const reconciling = api.reconcile(other);
    await vi.waitFor(() => {
      expect(catalog.held).toBe(4);
    });
    const opening = api.details(reconciled, 2);
    await vi.waitFor(() => {
      expect(fullRecords.lookups).toBe(1);
    });
    const askedWhileHeld = [...api.catalog.fullRecordsAsked];
    catalog.release();

    expect(askedWhileHeld).toStrictEqual([]);
    await expect((await opening).json()).resolves.toMatchObject({ isComplete: true });
    expect((await reconciling).status).toBe(200);
  });
});
