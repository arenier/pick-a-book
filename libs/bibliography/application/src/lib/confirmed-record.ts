import {
  BookNotConfirmed,
  BookReconciliationNotFound,
  type BookReconciliationRepositoryPort,
  type CatalogRecord,
  type InvalidValue,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import { parseBooks, storedFor, type DetectedBooksCommand } from './detected-books.js';

/** One book among those of a scan. */
export interface OneBookCommand extends DetectedBooksCommand {
  /** Which of the books: its index on the shelf. */
  readonly position: number;
}

/** Why a book has no record to read. */
export type NoConfirmedRecord = BookNotConfirmed | BookReconciliationNotFound | InvalidValue;

/** The record a book was confirmed on, by the rule or by the user. */
export async function confirmedRecordOf(
  reconciliations: BookReconciliationRepositoryPort,
  command: OneBookCommand,
): Promise<Result<CatalogRecord, NoConfirmedRecord>> {
  const parsed = parseBooks(command);
  if (!parsed.ok) {
    return parsed;
  }
  const book = parsed.value.find(({ ref }) => ref.position === command.position);
  if (book === undefined) {
    return err(new BookReconciliationNotFound());
  }
  const stored = await reconciliations.findByScan(book.ref.scanRef);
  const current = storedFor(book, stored).current();
  return current.status === 'confirmed' ? ok(current.retained.record) : err(new BookNotConfirmed());
}
