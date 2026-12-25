import { isWireDetail } from '../model/entry-detail';
import { isWireBook, toDetectedBook } from '../model/detected-book';
import { isRecord } from '../model/history-entry';
import type { RescanAnswer } from '../model/history-state';
import type { Answer } from './http';

/** How often the upload is read again: soon enough for a screen that waits, far from the limit. */
const READ_EVERY_MS = 3000;

/**
 * Whether the answer of an analysis was lost on its way (specs/005-authentication, FR-018). The
 * shared address cuts an answer at sixty seconds and says 502 or 504 itself, as the API does when
 * the recognition service fails: only the API's own body, with its `statusCode`, tells them apart.
 *
 * `photo-upload` has its own copy of this file: a slice does not import another, and each reads
 * the upload with its own guard.
 */
export function isLost(answer: Answer): boolean {
  return (
    answer.reached &&
    answer.status >= 500 &&
    !(isRecord(answer.body) && typeof answer.body['statusCode'] === 'number')
  );
}

/**
 * Reads the upload until its new analysis has ended, or the deadline has passed. Only ever reads:
 * the analysis goes on by itself, and asking for it again would pay for a second one. A read that
 * fails says nothing of the analysis, and is made again.
 *
 * `analysing` is what tells the end: the upload keeps the outcome of the analysis before, a
 * failure, until this one has its own.
 */
export async function awaitLostRescan(
  read: () => Promise<Answer>,
  deadline: AbortSignal,
  pause: (ms: number) => Promise<void>,
): Promise<RescanAnswer> {
  if (deadline.aborted) {
    return { status: 'error', failure: 'overdue' };
  }
  const answer = await read();
  if (answer.reached && answer.status === 200 && isWireDetail(answer.body)) {
    if (answer.body.outcome === 'completed') {
      const books = (answer.body.books ?? []).filter((book) => isWireBook(book));
      return { status: 'completed', books: books.map((book) => toDetectedBook(book)) };
    }
    if (!answer.body.analysing) {
      return { status: 'error', failure: 'upstream' };
    }
  }
  await pause(READ_EVERY_MS);

  return awaitLostRescan(read, deadline, pause);
}

export const pauseFor = async (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
