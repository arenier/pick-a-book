import {
  BookReconciliation,
  ReadBook,
  ShelfBookRef,
  type InvalidValue,
} from '@pick-a-book/bibliography-domain';
import { err, ok, type Result } from '@pick-a-book/shared-result';

import type { DetectedBookInput } from './reconciliation.dto.js';

/** The books of one scan, as the orchestrator hands them over. */
export interface DetectedBooksCommand {
  /** The id of the scan the books were detected in. */
  readonly scanRef: string;
  readonly books: readonly DetectedBookInput[];
}

/** A detected book, with the domain's reference and reading of it. */
export interface ParsedBook {
  readonly input: DetectedBookInput;
  readonly ref: ShelfBookRef;
  readonly read: ReadBook;
}

/**
 * The books of the command, proven by the domain and in shelf order. An `Err` is an input
 * recognition could not have produced: a scan id that is not a UUID, an empty title.
 */
export function parseBooks(command: DetectedBooksCommand): Result<ParsedBook[], InvalidValue> {
  const parsed: ParsedBook[] = [];
  for (const input of command.books) {
    const ref = ShelfBookRef.of({ scanRef: command.scanRef, position: input.position });
    if (!ref.ok) {
      return err(ref.error);
    }
    const read = ReadBook.of(input.title, input.author);
    if (!read.ok) {
      return err(read.error);
    }
    parsed.push({ input, ref: ref.value, read: read.value });
  }
  return ok(parsed.toSorted((left, right) => left.ref.position - right.ref.position));
}

/** What the storage kept of a book, or a book never searched. */
export function storedFor(
  book: ParsedBook,
  stored: readonly BookReconciliation[],
): BookReconciliation {
  return (
    stored.find((reconciliation) => reconciliation.bookRef.equals(book.ref)) ??
    BookReconciliation.start(book.ref)
  );
}
