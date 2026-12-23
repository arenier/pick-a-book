import { isWireReconciliation, toReconciledBook } from '../model/reconciled-book';
import type { ReconciliationAnswer } from '../model/reconciliation-state';

/**
 * Origin of the API. Inlined by Vite at build time: the frontend is served as static files from a
 * bucket (ADR 0004), with no server left to proxy anything at runtime.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

/**
 * How long an answer is waited for. The API takes up to 20 s for 30 books
 * (contracts/reconciliation-api.md §1): the rest is for a cold start and a slow network, so that a
 * verdict on its way is not given up on.
 */
const ANSWER_TIMEOUT_MS = 30_000;

export interface ApiOptions {
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
}

/** One request, told apart from no answer at all. A body that is not JSON reads as `null`. */
type Answer =
  | { readonly reached: false }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

/**
 * Reconciles the books of a scan still to search, and answers the state of every one
 * (`POST /shelf-photos/{id}/reconciliation`, contracts/reconciliation-api.md §1). Never rejects,
 * never a sentence: a failure is a kind the screen words (ADR 0011).
 */
export async function reconcileBooks(
  scanId: string,
  options: ApiOptions = {},
): Promise<ReconciliationAnswer> {
  return answerOf(await ask(options, scanId, 'POST'));
}

/**
 * The kept state of the books of a scan, the catalogue left alone (`GET …/reconciliation`,
 * contracts §2): a book never searched is `pending`. Never rejects, never a sentence.
 */
export async function readReconciliation(
  scanId: string,
  options: ApiOptions = {},
): Promise<ReconciliationAnswer> {
  return answerOf(await ask(options, scanId, 'GET'));
}

/**
 * `fetch` rejects only when nothing came back — a cut connection, a server out of reach, one that
 * held the request too long — and a response that is not JSON is not an error of the transport: it is a body no guard accepts.
 */
async function ask(options: ApiOptions, scanId: string, method: 'GET' | 'POST'): Promise<Answer> {
  const send = options.fetch ?? fetch;
  const url = `${options.baseUrl ?? API_BASE_URL}/shelf-photos/${encodeURIComponent(scanId)}/reconciliation`;
  const signal = options.timeout?.(ANSWER_TIMEOUT_MS) ?? AbortSignal.timeout(ANSWER_TIMEOUT_MS);
  let response: Response;
  try {
    response = await send(url, { method, signal });
  } catch {
    return { reached: false };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    if (signal.aborted) {
      return { reached: false };
    }
    // Not JSON: left as null.
  }

  return { reached: true, status: response.status, body };
}

/**
 * The books, or the kind of failure. Only the limit by source is told apart, by its `code`
 * (research.md §10): a 404 or a 409 cannot come from the screens that call this, and reads as
 * unexpected like any other answer off the contract.
 */
function answerOf(answer: Answer): ReconciliationAnswer {
  if (!answer.reached) {
    return { status: 'error', failure: 'offline' };
  }
  if (answer.status === 200 && isWireReconciliation(answer.body)) {
    return { status: 'answered', books: answer.body.books.map((book) => toReconciledBook(book)) };
  }
  if (answer.status === 429 && codeOf(answer.body) === 'TOO_MANY_REQUESTS') {
    return { status: 'error', failure: 'rate_limited' };
  }

  return { status: 'error', failure: 'unexpected' };
}

/** The stable `code` an error body carries — never its `message`. */
function codeOf(body: unknown): string | undefined {
  return typeof body === 'object' &&
    body !== null &&
    'code' in body &&
    typeof body.code === 'string'
    ? body.code
    : undefined;
}
