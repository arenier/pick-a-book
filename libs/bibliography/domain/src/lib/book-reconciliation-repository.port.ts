import type { Result } from '@pick-a-book/shared-result';

import type { BookAlreadyReconciled } from './book-already-reconciled.error.js';
import type { BookReconciliation, ReconciliationAttempt } from './book-reconciliation.js';

export const BOOK_RECONCILIATION_REPOSITORY_PORT = 'BookReconciliationRepositoryPort';

/**
 * Where the reconciliations are kept, attempts and candidates whole (FR-015, research.md §8). A
 * database that is down is not modelled: the promise rejects (ADR 0013).
 */
export interface BookReconciliationRepositoryPort {
  /**
   * The books of a scan that have at least one attempt, each with its attempts in the order they
   * were made. `scanRef` is the scan id of `ShelfBookRef`.
   */
  findByScan(scanRef: string): Promise<readonly BookReconciliation[]>;
  /**
   * Keeps an attempt with every record it examined. `BookAlreadyReconciled` when the book already
   * has a definitive attempt — the storage closes that race, two requests at once included.
   */
  saveAttempt(attempt: ReconciliationAttempt): Promise<Result<void, BookAlreadyReconciled>>;
}
