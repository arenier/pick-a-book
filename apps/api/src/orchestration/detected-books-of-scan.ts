import type { DetectedBooksCommand } from '@pick-a-book/bibliography-application';
import type { GetShelfScanUseCase } from '@pick-a-book/recognition-application';
import { err, ok, type Err, type Result } from '@pick-a-book/shared-result';

import { ShelfScanNotCompleted } from './shelf-scan-not-completed.error';

/**
 * The failure a use case declares, read off its signature: the orchestration names the other
 * contexts' errors without importing their domain (ADR 0003).
 */
export type FailureOf<UseCase extends { execute(command: never): Promise<unknown> }> =
  Awaited<ReturnType<UseCase['execute']>> extends infer Outcome
    ? Outcome extends Err<infer Failure>
      ? Failure
      : never
    : never;

/** What the orchestration asks recognition: one scan of the owner. */
export type ReadsShelfScan = Pick<GetShelfScanUseCase, 'execute'>;

export type ScanReadingFailure = FailureOf<ReadsShelfScan> | ShelfScanNotCompleted;

/**
 * The books recognition detected in a scan, as bibliography takes them: by their index in the
 * scan, with the author only when one was read, and never the reading confidence, which does not
 * enter the verdict (ADR 0014). An unknown scan, or someone else's, is passed through as is.
 */
export async function detectedBooksOf(
  recognition: ReadsShelfScan,
  id: string,
): Promise<Result<DetectedBooksCommand, ScanReadingFailure>> {
  const scan = await recognition.execute({ id });
  if (!scan.ok) {
    return scan;
  }
  const { books } = scan.value;
  if (scan.value.outcome !== 'completed' || books === undefined) {
    return err(new ShelfScanNotCompleted(scan.value.id));
  }
  return ok({
    scanRef: scan.value.id,
    books: books.map((book, position) =>
      book.author === undefined
        ? { position, title: book.title }
        : { position, title: book.title, author: book.author },
    ),
  });
}
