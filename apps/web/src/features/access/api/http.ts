import type { AccessFailure } from '../model/access-state';

/** Where the API answers: at the address of the page, which relays it (ADR 0016). */
const API_ROOT = '/api';

/** How long an answer is waited for: a cold start of the API and a slow network, with room to spare. */
const ANSWER_TIMEOUT_MS = 30_000;

export interface ApiOptions {
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
}

/** One request, told apart from no answer at all. A body that is not JSON reads as `null`. */
export type Answer =
  | { readonly reached: false }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

/** `fetch` rejects only when nothing came back: a cut connection, or an answer given up on. */
export async function ask(options: ApiOptions, path: string, init: RequestInit): Promise<Answer> {
  const send = options.fetch ?? fetch;
  const signal = options.timeout?.(ANSWER_TIMEOUT_MS) ?? AbortSignal.timeout(ANSWER_TIMEOUT_MS);
  let response: Response;
  try {
    response = await send(`${API_ROOT}${path}`, { ...init, signal });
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
    // Not JSON, as an empty answer is: left as null.
  }

  return { reached: true, status: response.status, body };
}

/** Whether the API itself refused, for want of a sign-in: a bare 401 says nothing of the device. */
export function isSignInRequired(answer: Answer): boolean {
  return answer.reached && codeOf(answer.body) === 'SIGN_IN_REQUIRED';
}

/** Why an answer that was not the one expected is a failure. */
export function failureOf(answer: Answer): AccessFailure {
  if (!answer.reached) {
    return 'offline';
  }

  return answer.status === 429 && codeOf(answer.body) === 'TOO_MANY_REQUESTS'
    ? 'rateLimited'
    : 'failed';
}

/** The stable `code` an error body carries — never its `message`. */
export function codeOf(body: unknown): string | undefined {
  return typeof body === 'object' &&
    body !== null &&
    'code' in body &&
    typeof body.code === 'string'
    ? body.code
    : undefined;
}
