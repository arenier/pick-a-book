import type { BookDetailsAnswer } from '../model/book-card-state';
import { isWireBookDetails, toBookDetails } from '../model/book-details';
import { ask, failureOf, type ApiOptions } from './http';

/**
 * How long a card is waited for. The API takes up to 5 s to complete a light record
 * (specs/004-bibliographic-enrichment, contracts/book-card-api.md §1): the rest is for the network.
 */
const DETAILS_TIMEOUT_MS = 10_000;

/**
 * What the catalogue says of a confirmed book (`GET /shelf-photos/{id}/books/{position}/details`).
 * Never rejects, never a sentence: a failure is a kind the screen words (ADR 0011).
 */
export async function readBookDetails(
  scanId: string,
  position: number,
  options: ApiOptions = {},
): Promise<BookDetailsAnswer> {
  const answer = await ask(options, {
    path: `/shelf-photos/${encodeURIComponent(scanId)}/books/${position}/details`,
    method: 'GET',
    timeoutMs: DETAILS_TIMEOUT_MS,
  });

  return answer.reached && answer.status === 200 && isWireBookDetails(answer.body)
    ? { status: 'answered', details: toBookDetails(answer.body) }
    : { status: 'error', failure: failureOf(answer) };
}
