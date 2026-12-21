import { describe, expect, it } from 'vitest';

import {
  aBookRef,
  anAttempt,
  attemptResults,
  kindOf,
  SCAN,
} from '../lib/testing/attempt-fixtures.js';
import { InMemoryBookReconciliationRepository } from './in-memory-book-reconciliation-repository.js';

/** The double carries the rule of the partial unique index of the real adapter. */
describe('InMemoryBookReconciliationRepository', () => {
  it('reads back the books of a scan, in shelf order, attempts in the order they were saved', async () => {
    const repository = new InMemoryBookReconciliationRepository();
    await repository.saveAttempt(anAttempt(attemptResults.not_found, aBookRef(2)));
    await repository.saveAttempt(anAttempt(attemptResults.not_verified, aBookRef(0)));
    await repository.saveAttempt(anAttempt(attemptResults.confirmed, aBookRef(0)));

    const books = await repository.findByScan(SCAN);

    expect(
      books.map((book) => [book.bookRef.position, book.attempts.map((a) => a.result.kind)]),
    ).toStrictEqual([
      [0, ['not_verified', 'judged']],
      [2, ['judged']],
    ]);
  });

  it('reads nothing of another scan', async () => {
    const repository = new InMemoryBookReconciliationRepository();
    await repository.saveAttempt(anAttempt(attemptResults.confirmed));

    await expect(repository.findByScan(crypto.randomUUID())).resolves.toStrictEqual([]);
  });

  it('refuses a second definitive attempt on a book, and keeps the first', async () => {
    const repository = new InMemoryBookReconciliationRepository();
    await repository.saveAttempt(anAttempt(attemptResults.confirmed));

    const second = await repository.saveAttempt(anAttempt(attemptResults.ambiguous));

    expect(kindOf(second)).toBe('book-already-reconciled');
    expect(repository.attempts).toHaveLength(1);
  });

  // The index covers definitive verdicts only: « non vérifié » attempts are never refused.
  it('keeps any « non vérifié » attempt', async () => {
    const repository = new InMemoryBookReconciliationRepository();
    await repository.saveAttempt(anAttempt(attemptResults.not_found));

    const saved = await repository.saveAttempt(anAttempt(attemptResults.not_verified));

    expect(saved.ok).toBe(true);
  });
});
