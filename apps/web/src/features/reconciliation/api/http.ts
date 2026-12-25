import type { ReconciliationFailure } from '../model/reconciliation-failure';

/** Where the API answers: at the address of the page, which relays it (ADR 0016). */
const API_ROOT = '/api';

export interface ApiOptions {
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
}

export interface ApiRequest {
  readonly path: string;
  readonly method: 'GET' | 'POST';
  /** How long the answer is waited for, its body included. */
  readonly timeoutMs: number;
}

/** One request, told apart from no answer at all. A body that is not JSON reads as `null`. */
export type Answer =
  | { readonly reached: false }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

/**
 * `fetch` rejects only when nothing came back — a cut connection, a server out of reach, one that
 * held the request too long — and a response that is not JSON is not an error of the transport: it
 * is a body no guard accepts.
 */
export async function ask(options: ApiOptions, request: ApiRequest): Promise<Answer> {
  const send = options.fetch ?? fetch;
  const url = `${API_ROOT}${request.path}`;
  const signal = options.timeout?.(request.timeoutMs) ?? AbortSignal.timeout(request.timeoutMs);
  let response: Response;
  try {
    response = await send(url, { method: request.method, signal });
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
 * The kind of failure of an answer that is not the one expected. Only the limit by source is told
 * apart, by its `code` (specs/003-bibliographic-reconciliation, research.md §10): a 404 or a 409
 * cannot come from the screens that call, and reads as unexpected like any answer off the contract.
 */
export function failureOf(answer: Answer): ReconciliationFailure {
  if (!answer.reached) {
    return 'offline';
  }

  return answer.status === 429 && codeOf(answer.body) === 'TOO_MANY_REQUESTS'
    ? 'rate_limited'
    : 'unexpected';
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
