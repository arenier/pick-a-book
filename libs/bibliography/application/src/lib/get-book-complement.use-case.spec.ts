import {
  bookDetailsOf,
  ComplementUnavailable,
  MatchingSettings,
  type AttemptResult,
  type BookDetailsReaderPort,
  type CatalogRecord,
  type ComplementVolume,
} from '@pick-a-book/bibliography-domain';
import { err, ok, unwrap } from '@pick-a-book/shared-result';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  InMemoryBookReconciliationRepository,
  InMemoryFullRecordRepository,
  ScriptedBookComplement,
} from '../testing/index.js';
import { GetBookComplementUseCase } from './get-book-complement.use-case.js';
import {
  aLightAttempt,
  anAttempt,
  attemptResults,
  kindOf,
  SCAN,
} from './testing/attempt-fixtures.js';

const SUMMARY =
  'Un résumé inventé, assez long pour dire de quoi parle le livre : une île, ses marées et ceux qui les comptent.';

const command = {
  scanRef: SCAN,
  books: [{ position: 0, title: 'La Peste', author: 'Albert Camus' }],
  position: 0,
};

const VOLUME: ComplementVolume = {
  title: 'La peste',
  authors: ['Albert Camus'],
  summary: SUMMARY,
  link: 'https://books.example/volume',
};
const FOUND = {
  kind: 'found',
  complement: { summary: SUMMARY, link: 'https://books.example/volume' },
};

/** Reads a summary in the records whose identifiers are given, and nothing in the others. */
const readerFinding = (...withSummary: readonly string[]): BookDetailsReaderPort => ({
  read: (record: CatalogRecord) =>
    bookDetailsOf({
      recordUrl: 'https://catalogue.test/',
      edition: {},
      ...(withSummary.includes(record.id.value) ? { summary: { text: 'De la BnF.' } } : {}),
    }),
});

async function aShelf(
  result: AttemptResult,
  complements: ScriptedBookComplement,
  reader = readerFinding(),
) {
  const reconciliations = new InMemoryBookReconciliationRepository();
  await reconciliations.saveAttempt(anAttempt(result));
  const fullRecords = new InMemoryFullRecordRepository();
  const useCase = new GetBookComplementUseCase(
    reconciliations,
    fullRecords,
    reader,
    complements,
    MatchingSettings.defaults(),
  );
  return { useCase, fullRecords, reconciliations };
}

describe('GetBookComplementUseCase, for a book the BnF does not sum up', () => {
  it('answers the volume that is the same book', async () => {
    const complements = new ScriptedBookComplement(ok([VOLUME]));
    const { useCase } = await aShelf(attemptResults.confirmed, complements);

    await expect(useCase.execute(command)).resolves.toStrictEqual(ok(FOUND));
    expect(complements.asked).toStrictEqual(['ark:/1']);
  });

  it('answers none when no volume is the same book', async () => {
    const other = { ...VOLUME, authors: ['Marguerite Duras'] };
    const { useCase } = await aShelf(
      attemptResults.confirmed,
      new ScriptedBookComplement(ok([other])),
    );

    await expect(useCase.execute(command)).resolves.toStrictEqual(ok({ kind: 'none' }));
  });

  // FR-011: nothing Google Books returns is kept.
  it('writes nothing', async () => {
    const { useCase, fullRecords, reconciliations } = await aShelf(
      attemptResults.confirmed,
      new ScriptedBookComplement(ok([VOLUME])),
    );
    const before = structuredClone(await reconciliations.findByScan(SCAN));

    await useCase.execute(command);

    expect(fullRecords.records.size).toBe(0);
    expect(structuredClone(await reconciliations.findByScan(SCAN))).toStrictEqual(before);
  });
});

// FR-010: Google Books is asked only when the record is known to hold no summary.
describe('GetBookComplementUseCase, asking nothing', () => {
  it('leaves Google Books alone when the BnF has a summary', async () => {
    const complements = new ScriptedBookComplement(ok([VOLUME]));
    const { useCase } = await aShelf(
      attemptResults.confirmed,
      complements,
      readerFinding('ark:/1'),
    );

    await expect(useCase.execute(command)).resolves.toStrictEqual(ok({ kind: 'none' }));
    expect(complements.asked).toStrictEqual([]);
  });

  it('leaves Google Books alone while only a light record is known', async () => {
    const complements = new ScriptedBookComplement(ok([VOLUME]));
    const { useCase } = await aShelf(aLightAttempt.result, complements);

    await expect(useCase.execute(command)).resolves.toStrictEqual(ok({ kind: 'none' }));
    expect(complements.asked).toStrictEqual([]);
  });

  it('reads the full record a light one was completed with', async () => {
    const complements = new ScriptedBookComplement(ok([VOLUME]));
    const { useCase, fullRecords } = await aShelf(aLightAttempt.result, complements);
    await fullRecords.save(aLightAttempt.fullRecord);

    await expect(useCase.execute(command)).resolves.toStrictEqual(ok(FOUND));
  });

  it('refuses a book that is not confirmed', async () => {
    const complements = new ScriptedBookComplement(ok([VOLUME]));
    const { useCase } = await aShelf(attemptResults.ambiguous, complements);

    expect(kindOf(await useCase.execute(command))).toBe('book-not-confirmed');
    expect(complements.asked).toStrictEqual([]);
  });

  it('refuses a position the shelf does not have', async () => {
    const { useCase } = await aShelf(attemptResults.confirmed, new ScriptedBookComplement(ok([])));

    expect(kindOf(await useCase.execute({ ...command, position: 1 }))).toBe(
      'book-reconciliation-not-found',
    );
  });
});

// FR-015: the book stays confirmed, and the caller is told why for its logs only.
describe('GetBookComplementUseCase, when Google Books fails', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['unavailable', 'quota', 'refused', 'invalid_response'] as const)(
    'says why it has none: %s',
    async (cause) => {
      const { useCase } = await aShelf(
        attemptResults.confirmed,
        new ScriptedBookComplement(err(new ComplementUnavailable(cause))),
      );

      await expect(useCase.execute(command)).resolves.toStrictEqual(
        ok({ kind: 'unavailable', cause }),
      );
    },
  );

  it('gives up after five seconds, and cuts the request', async () => {
    const complements = new ScriptedBookComplement('silence');
    const { useCase } = await aShelf(attemptResults.confirmed, complements);

    const answering = useCase.execute(command);
    await vi.advanceTimersByTimeAsync(4999);
    expect(complements.signals.map((signal) => signal.aborted)).toStrictEqual([false]);
    await vi.advanceTimersByTimeAsync(1);

    expect(unwrap(await answering)).toStrictEqual({ kind: 'unavailable', cause: 'unavailable' });
    expect(complements.signals.map((signal) => signal.aborted)).toStrictEqual([true]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
