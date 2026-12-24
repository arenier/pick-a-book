import {
  isWireBookComplement,
  toBookComplement,
  type BookComplement,
} from '../model/book-complement';
import { ask, type ApiOptions } from './http';

/** The API gives Google Books 5 s (contracts/book-card-api.md §2): the rest is for the network. */
const COMPLEMENT_TIMEOUT_MS = 8000;

/**
 * What Google Books brings to a book the BnF does not sum up
 * (`GET /shelf-photos/{id}/books/{position}/complement`), or `undefined`. A failure is no
 * different from nothing found: the card then has no block, and says nothing of it (FR-015).
 */
export async function readBookComplement(
  scanId: string,
  position: number,
  options: ApiOptions = {},
): Promise<BookComplement | undefined> {
  const answer = await ask(options, {
    path: `/shelf-photos/${encodeURIComponent(scanId)}/books/${position}/complement`,
    method: 'GET',
    timeoutMs: COMPLEMENT_TIMEOUT_MS,
  });

  return answer.reached && answer.status === 200 && isWireBookComplement(answer.body)
    ? toBookComplement(answer.body)
    : undefined;
}
