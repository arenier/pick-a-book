import { areWireBooks, type WireBook } from '../model/detected-book';
import { isRecord, type Answer } from './http';

/** How often the upload is read again: soon enough for a screen that waits, far from the limit. */
const READ_EVERY_MS = 3000;

/**
 * Whether the answer of an analysis was lost on its way (specs/005-authentication, FR-018). The
 * shared address cuts an answer at sixty seconds and says 502 or 504 itself, as the API does when
 * the recognition service fails: only the API's own body, with its `statusCode`, tells them apart.
 *
 * `upload-history` has its own copy of this file: a slice does not import another, and each reads
 * the upload with its own guard.
 */
export function isLost(answer: Extract<Answer, { reached: true }>): boolean {
  return (
    answer.status >= 500 &&
    !(isRecord(answer.body) && typeof answer.body['statusCode'] === 'number')
  );
}

/** How an analysis whose answer was lost ended, in the words of `UploadFailure` when it did badly. */
export type LostScanEnd =
  | { readonly kind: 'completed'; readonly books: readonly WireBook[] }
  | { readonly kind: 'upstream' }
  | { readonly kind: 'overdue' };

/**
 * Reads the upload until its analysis has ended, or the deadline has passed. Only ever reads: the
 * analysis goes on by itself, and asking for it again would pay for a second one. A read that
 * fails says nothing of the analysis, and is made again.
 */
export async function awaitLostScan(
  read: () => Promise<Answer>,
  deadline: AbortSignal,
  pause: (ms: number) => Promise<void>,
): Promise<LostScanEnd> {
  if (deadline.aborted) {
    return { kind: 'overdue' };
  }
  const answer = await read();
  const detail = answer.reached && answer.status === 200 ? answer.body : undefined;
  if (isRecord(detail) && detail['outcome'] === 'completed' && areWireBooks(detail['books'])) {
    return { kind: 'completed', books: detail['books'] };
  }
  if (isRecord(detail) && detail['analysing'] === false) {
    return { kind: 'upstream' };
  }
  await pause(READ_EVERY_MS);

  return awaitLostScan(read, deadline, pause);
}

export const pauseFor = async (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
