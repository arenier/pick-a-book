import type {
  BookReconciliationRepositoryPort,
  InvalidValue,
} from '@pick-a-book/bibliography-domain';
import { ok, type Result } from '@pick-a-book/shared-result';

import { parseBooks, storedFor, type DetectedBooksCommand } from './detected-books.js';
import { toBookReconciliationDto, type ShelfReconciliationDto } from './reconciliation.dto.js';

export type GetShelfReconciliationCommand = DetectedBooksCommand;

/**
 * Where each book of a scan stands, as it was kept: `pending` for a book never searched. Asks no
 * catalogue: the history and the display read the store (SC-005).
 */
export class GetShelfReconciliationUseCase {
  constructor(private readonly repository: BookReconciliationRepositoryPort) {}

  async execute(
    command: GetShelfReconciliationCommand,
  ): Promise<Result<ShelfReconciliationDto, InvalidValue>> {
    const parsed = parseBooks(command);
    if (!parsed.ok) {
      return parsed;
    }
    const first = parsed.value.at(0);
    if (first === undefined) {
      return ok({ books: [] });
    }
    const stored = await this.repository.findByScan(first.ref.scanRef);
    return ok({
      books: parsed.value.map((book) =>
        toBookReconciliationDto(book.input, storedFor(book, stored)),
      ),
    });
  }
}
