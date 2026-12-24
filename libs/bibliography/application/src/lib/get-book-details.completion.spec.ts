import {
  bookDetailsOf,
  CatalogRecord,
  type BookDetailsReaderPort,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it, vi } from 'vitest';

import {
  InMemoryBookReconciliationRepository,
  InMemoryFullRecordRepository,
  ScriptedBibliographicCatalog,
} from '../testing/index.js';
import { GetBookDetailsUseCase } from './get-book-details.use-case.js';
import { MAX_CATALOG_REQUESTS, RequestSlots } from './request-slots.js';
import { aScoredRecord, anAttempt, attemptResults, SCAN } from './testing/attempt-fixtures.js';
import { onFakeTimers } from './testing/reconciling.js';

const ID = 'ark:/1';

const aRecordIn = (format: 'unimarc' | 'dublin-core') =>
  unwrap(
    CatalogRecord.of({
      id: ID,
      title: 'La peste',
      authors: [],
      context: {},
      raw: `<${format}/>`,
      format,
    }),
  );

const LIGHT = aRecordIn('dublin-core');
const FULL = aRecordIn('unimarc');

const reader: BookDetailsReaderPort = {
  read: ({ format }) =>
    bookDetailsOf({ recordUrl: ID, summary: { text: `a ${format} record` }, edition: {} }),
};

/** A book confirmed on a light record, and the use case over it. */
async function aLightConfirmation(
  catalog: ScriptedBibliographicCatalog,
  slots = new RequestSlots(MAX_CATALOG_REQUESTS),
) {
  const repository = new InMemoryBookReconciliationRepository();
  await repository.saveAttempt(
    anAttempt({
      ...attemptResults.confirmed,
      outcome: {
        ...attemptResults.confirmed.outcome,
        retained: { ...aScoredRecord(ID), record: LIGHT },
      },
    }),
  );
  const fullRecords = new InMemoryFullRecordRepository();
  const useCase = new GetBookDetailsUseCase(repository, reader, catalog, fullRecords, slots);
  const open = async () => {
    const books = [{ position: 0, title: 'La Peste', author: 'Albert Camus' }];
    const details = unwrap(await useCase.execute({ scanRef: SCAN, books, position: 0 }));
    return [details.isComplete, details.summary?.text];
  };
  return { open, repository, fullRecords };
}

const COMPLETE = [true, 'a unimarc record'];
const INCOMPLETE = [false, 'a dublin-core record'];

// Some books are confirmed on a light record, with no pages nor price (spec, FR-008).
describe('GetBookDetailsUseCase, for a book confirmed on a light record', () => {
  onFakeTimers();

  it('asks the catalogue for the full record, once', async () => {
    const catalog = new ScriptedBibliographicCatalog().holds(FULL);
    const { open } = await aLightConfirmation(catalog);

    const first = open();
    await vi.runAllTimersAsync();
    const second = open();
    await vi.runAllTimersAsync();

    await expect(first).resolves.toStrictEqual(COMPLETE);
    await expect(second).resolves.toStrictEqual(COMPLETE);
    expect(catalog.fullRecordsAsked).toStrictEqual([ID]);
  });

  it('leaves the attempt as it was: it says what the verdict rested on', async () => {
    const { open, repository } = await aLightConfirmation(
      new ScriptedBibliographicCatalog().holds(FULL),
    );
    const before = JSON.stringify(repository.attempts);

    const opened = open();
    await vi.runAllTimersAsync();
    await opened;

    expect(JSON.stringify(repository.attempts)).toBe(before);
  });
});

describe('GetBookDetailsUseCase, for a light record the catalogue does not complete', () => {
  onFakeTimers();

  it('answers what it knows when the catalogue fails, and asks again the next time', async () => {
    const catalog = new ScriptedBibliographicCatalog().failsToHold(ID).holds(FULL);
    const { open, fullRecords } = await aLightConfirmation(catalog);

    const first = open();
    await vi.runAllTimersAsync();
    await expect(first).resolves.toStrictEqual(INCOMPLETE);
    expect(fullRecords.records.size).toBe(0);

    const second = open();
    await vi.runAllTimersAsync();
    await expect(second).resolves.toStrictEqual(COMPLETE);
  });

  it('answers what it knows when the catalogue no longer has the record', async () => {
    const { open } = await aLightConfirmation(new ScriptedBibliographicCatalog());

    const opened = open();
    await vi.runAllTimersAsync();

    await expect(opened).resolves.toStrictEqual(INCOMPLETE);
  });
});

describe('GetBookDetailsUseCase, waiting for a full record', () => {
  onFakeTimers();

  it('gives up after 4 s', async () => {
    const { open } = await aLightConfirmation(new ScriptedBibliographicCatalog().neverHolds(ID));
    const answered = vi.fn<(details: unknown) => void>();
    const opened = open().finally(() => {
      answered('done');
    });

    await vi.advanceTimersByTimeAsync(3999);
    expect(answered).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    await expect(opened).resolves.toStrictEqual(INCOMPLETE);
  });

  // The bound on the BnF is one for the instance, reconciliations included (ADR 0014).
  it('takes its turn among the requests to the catalogue', async () => {
    const catalog = new ScriptedBibliographicCatalog().holds(FULL);
    const slots = new RequestSlots(1);
    await slots.acquire(new AbortController().signal);
    const { open } = await aLightConfirmation(catalog, slots);

    const opened = open();
    await vi.advanceTimersByTimeAsync(1000);
    expect(catalog.fullRecordsAsked).toStrictEqual([]);
    slots.release();
    await vi.runAllTimersAsync();

    await expect(opened).resolves.toStrictEqual(COMPLETE);
  });
});
