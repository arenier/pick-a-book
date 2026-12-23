import type {
  GetShelfReconciliationUseCase,
  ShelfReconciliationDto,
} from '@pick-a-book/bibliography-application';
import type { Result } from '@pick-a-book/shared-result';

import {
  detectedBooksOf,
  type FailureOf,
  type ReadsShelfScan,
  type ScanReadingFailure,
} from './detected-books-of-scan';

type ReadsReconciliation = Pick<GetShelfReconciliationUseCase, 'execute'>;

export type GetShelfPhotoReconciliationFailure =
  | ScanReadingFailure
  | FailureOf<ReadsReconciliation>;

/**
 * The kept reconciliation of one upload of the owner, without asking the catalogue (SC-005): a
 * book never searched reads as `pending`. Carries no rule of either context (ADR 0003).
 */
export class GetShelfPhotoReconciliationUseCase {
  constructor(
    private readonly recognition: ReadsShelfScan,
    private readonly bibliography: ReadsReconciliation,
  ) {}

  async execute(command: {
    readonly id: string;
  }): Promise<Result<ShelfReconciliationDto, GetShelfPhotoReconciliationFailure>> {
    const books = await detectedBooksOf(this.recognition, command.id);
    if (!books.ok) {
      return books;
    }
    return this.bibliography.execute(books.value);
  }
}
