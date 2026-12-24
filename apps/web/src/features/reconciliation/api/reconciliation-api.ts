import { isWireReconciliation, toReconciledBook } from '../model/reconciled-book';
import type { ReconciliationAnswer } from '../model/reconciliation-state';
import { ask, failureOf, type Answer, type ApiOptions } from './http';

/**
 * How long an answer is waited for. The API takes up to 20 s for 30 books
 * (contracts/reconciliation-api.md §1): the rest is for a cold start and a slow network, so that a
 * verdict on its way is not given up on.
 */
const ANSWER_TIMEOUT_MS = 30_000;

/**
 * Reconciles the books of a scan still to search, and answers the state of every one
 * (`POST /shelf-photos/{id}/reconciliation`, contracts/reconciliation-api.md §1). Never rejects,
 * never a sentence: a failure is a kind the screen words (ADR 0011).
 */
export async function reconcileBooks(
  scanId: string,
  options: ApiOptions = {},
): Promise<ReconciliationAnswer> {
  return answerOf(await askReconciliation(options, scanId, 'POST'));
}

/**
 * The kept state of the books of a scan, the catalogue left alone (`GET …/reconciliation`,
 * contracts §2): a book never searched is `pending`. Never rejects, never a sentence.
 */
export async function readReconciliation(
  scanId: string,
  options: ApiOptions = {},
): Promise<ReconciliationAnswer> {
  return answerOf(await askReconciliation(options, scanId, 'GET'));
}

const askReconciliation = async (options: ApiOptions, scanId: string, method: 'GET' | 'POST') =>
  ask(options, {
    path: `/shelf-photos/${encodeURIComponent(scanId)}/reconciliation`,
    method,
    timeoutMs: ANSWER_TIMEOUT_MS,
  });

/** The books, or the kind of failure. */
function answerOf(answer: Answer): ReconciliationAnswer {
  return answer.reached && answer.status === 200 && isWireReconciliation(answer.body)
    ? { status: 'answered', books: answer.body.books.map((book) => toReconciledBook(book)) }
    : { status: 'error', failure: failureOf(answer) };
}
