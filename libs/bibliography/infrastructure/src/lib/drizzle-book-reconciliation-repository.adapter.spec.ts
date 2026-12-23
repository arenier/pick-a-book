import type { Result } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { DrizzleBookReconciliationRepositoryAdapter } from './drizzle-book-reconciliation-repository.adapter.js';
import { anAttempt, results } from './testing/attempts.js';
import { aMigratedPool, decideOnScan, rowsOfScan } from './testing/migrated-pool.js';

/** The kind of a result's error, or `ok`. */
const kindOf = (result: Result<unknown, { readonly kind: string }>) =>
  result.ok ? 'ok' : result.error.kind;

/** Runs against the Postgres of docker-compose; every case works on a fresh scan id. */
describe('DrizzleBookReconciliationRepositoryAdapter, reading back', () => {
  const repository = new DrizzleBookReconciliationRepositoryAdapter(aMigratedPool());

  it.each(Object.entries(results))(
    'keeps a %s attempt, records and all, and reads it back whole',
    async (_verdict, result) => {
      const scanRef = crypto.randomUUID();
      const attempt = anAttempt(result, { scanRef, author: 'Albert Camus' });

      const saved = await repository.saveAttempt(attempt);
      const reconciliations = await repository.findByScan(scanRef);

      expect(kindOf(saved)).toBe('ok');
      expect(reconciliations.map((reconciliation) => reconciliation.attempts)).toStrictEqual([
        [attempt],
      ]);
    },
  );

  it('reads a book read with no author as having none', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));

    const reconciliations = await repository.findByScan(scanRef);

    expect(
      reconciliations.flatMap((reconciliation) =>
        reconciliation.attempts.map((attempt) => attempt.read.author),
      ),
    ).toStrictEqual([undefined]);
  });

  it('reads the books of one scan only, in shelf order', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.not_found, { scanRef, position: 2 }));
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef, position: 0 }));
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef: crypto.randomUUID() }));

    const reconciliations = await repository.findByScan(scanRef);

    expect(reconciliations.map((reconciliation) => reconciliation.bookRef.position)).toStrictEqual([
      0, 2,
    ]);
  });

  it('reads nothing for a scan never reconciled', async () => {
    await expect(repository.findByScan(crypto.randomUUID())).resolves.toStrictEqual([]);
  });
});

describe('DrizzleBookReconciliationRepositoryAdapter, one definitive attempt per book', () => {
  const pool = aMigratedPool();
  const repository = new DrizzleBookReconciliationRepositoryAdapter(pool);

  it('refuses a second definitive attempt on a book, and writes nothing for it', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));

    const second = await repository.saveAttempt(anAttempt(results.not_found, { scanRef }));

    expect(kindOf(second)).toBe('book-already-reconciled');
    await expect(rowsOfScan(pool, 'reconciliation_attempts', scanRef)).resolves.toBe(1);
    await expect(rowsOfScan(pool, 'reconciliation_candidates', scanRef)).resolves.toBe(2);
  });

  // Two reconciliations of the same scan at once (research.md §3): one wins, the other is told.
  it('lets one of two simultaneous definitive attempts through', async () => {
    const scanRef = crypto.randomUUID();

    const outcomes = await Promise.all([
      repository.saveAttempt(anAttempt(results.confirmed, { scanRef })),
      repository.saveAttempt(anAttempt(results.ambiguous, { scanRef })),
    ]);

    expect(outcomes.map((outcome) => kindOf(outcome)).toSorted()).toStrictEqual([
      'book-already-reconciled',
      'ok',
    ]);
    await expect(rowsOfScan(pool, 'reconciliation_attempts', scanRef)).resolves.toBe(1);
  });
});

describe('DrizzleBookReconciliationRepositoryAdapter, a decision of the user (FR-016)', () => {
  const pool = aMigratedPool();
  const repository = new DrizzleBookReconciliationRepositoryAdapter(pool);

  const readAfter = async (decision: Parameters<typeof decideOnScan>[2]) => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.ambiguous, { scanRef }));
    await decideOnScan(pool, scanRef, decision);
    return repository.findByScan(scanRef);
  };

  it('reads the candidate chosen as the record of the book', async () => {
    const [book] = await readAfter({ kind: 'chosen', recordId: 'ark:/12148/cb2' });

    expect(book.current()).toMatchObject({
      status: 'confirmed',
      by: 'user',
      retained: { record: { id: { value: 'ark:/12148/cb2' } } },
    });
  });

  it('reads a book no candidate fits as not found', async () => {
    const [book] = await readAfter({ kind: 'rejected' });

    expect(book.current().status).toBe('not_found');
  });
});

describe('DrizzleBookReconciliationRepositoryAdapter, a book the catalogue failed once', () => {
  const repository = new DrizzleBookReconciliationRepositoryAdapter(aMigratedPool());

  it('accepts a definitive attempt after a catalogue that did not answer, in that order', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.not_verified, { scanRef }));

    const retry = await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));
    const reconciliations = await repository.findByScan(scanRef);

    expect(kindOf(retry)).toBe('ok');
    expect(
      reconciliations.flatMap((reconciliation) =>
        reconciliation.attempts.map((attempt) => attempt.result.kind),
      ),
    ).toStrictEqual(['not_verified', 'judged']);
  });

  // The run the catalogue failed may end last: its attempt is kept, and hides nothing.
  it('reads a verdict back as the status of the book after a late failure', async () => {
    const scanRef = crypto.randomUUID();
    await repository.saveAttempt(anAttempt(results.confirmed, { scanRef }));

    const late = await repository.saveAttempt(anAttempt(results.not_verified, { scanRef }));
    const reconciliations = await repository.findByScan(scanRef);

    expect(kindOf(late)).toBe('ok');
    expect(
      reconciliations.map((reconciliation) => [
        reconciliation.attempts.length,
        reconciliation.current().status,
      ]),
    ).toStrictEqual([[2, 'confirmed']]);
  });
});
