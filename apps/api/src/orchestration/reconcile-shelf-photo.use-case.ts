import type {
  ReconcileDetectedBooksUseCase,
  ShelfReconciliationDto,
} from '@pick-a-book/bibliography-application';
import type { Result } from '@pick-a-book/shared-result';

import {
  detectedBooksOf,
  type FailureOf,
  type ReadsShelfScan,
  type ScanReadingFailure,
} from './detected-books-of-scan';

type ReconcilesBooks = Pick<ReconcileDetectedBooksUseCase, 'execute'>;

export type ReconcileShelfPhotoFailure = ScanReadingFailure | FailureOf<ReconcilesBooks>;

/**
 * Reconciles the books detected in one upload of the owner (specs/003-bibliographic-reconciliation,
 * US1): recognition gives the books, bibliography reconciles those still to search and answers
 * the state of every one. Carries no rule of either context (ADR 0003).
 */
export class ReconcileShelfPhotoUseCase {
  constructor(
    private readonly recognition: ReadsShelfScan,
    private readonly bibliography: ReconcilesBooks,
  ) {}

  async execute(command: {
    readonly id: string;
  }): Promise<Result<ShelfReconciliationDto, ReconcileShelfPhotoFailure>> {
    const books = await detectedBooksOf(this.recognition, command.id);
    if (!books.ok) {
      return books;
    }
    return this.bibliography.execute(books.value);
  }
}
