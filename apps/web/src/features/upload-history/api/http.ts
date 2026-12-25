import { isRecord } from '../model/history-entry';
import type { HistoryFailure } from '../model/history-state';

/** Where the API answers: at the address of the page, which relays it (ADR 0016). */
export const API_ROOT = '/api';

/** How long a read is waited for: a cold start of the API and a slow network, with room to spare. */
const READ_TIMEOUT_MS = 30_000;

export interface ApiOptions {
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
  /** Waits between two reads of an analysis whose answer was lost; injected by the specs. */
  readonly pause?: (ms: number) => Promise<void>;
}

export const timeoutOf = (options: ApiOptions, ms: number): AbortSignal =>
  options.timeout?.(ms) ?? AbortSignal.timeout(ms);

/** One request, told apart from no answer at all. A body that is not JSON reads as `null`. */
export type Answer =
  | { readonly reached: false; readonly cause: 'cut' | 'timeout' }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

/**
 * `fetch` rejects only when nothing came back — a cut connection, a server out of reach, or one
 * that had not answered, its body included, when `signal` fired — and a response that is not JSON is not an
 * error of the transport: it is a body no guard accepts.
 */
export async function ask(
  options: ApiOptions,
  path: string,
  init: RequestInit = {},
  signal: AbortSignal = timeoutOf(options, READ_TIMEOUT_MS),
): Promise<Answer> {
  const send = options.fetch ?? fetch;
  let response: Response;
  try {
    response = await send(`${API_ROOT}${path}`, { ...init, signal });
  } catch {
    return { reached: false, cause: signal.aborted ? 'timeout' : 'cut' };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    if (signal.aborted) {
      return { reached: false, cause: 'timeout' };
    }
    // Not JSON: left as null.
  }

  return { reached: true, status: response.status, body };
}

/** The stable `code` an error body carries (research.md §10) — never its `message`. */
export function codeOf(body: unknown): string | undefined {
  return isRecord(body) && typeof body['code'] === 'string' ? body['code'] : undefined;
}

/**
 * Why a read of the history failed, from a response that was not the one expected: nothing
 * answered, the limit by source tripped, or something the front does not know.
 */
export function failureOf(answer: Answer): HistoryFailure {
  if (!answer.reached) {
    return 'offline';
  }

  return answer.status === 429 && codeOf(answer.body) === 'TOO_MANY_REQUESTS'
    ? 'rateLimited'
    : 'unexpected';
}
