import { isRecord } from '../model/history-entry';
import type { HistoryFailure } from '../model/history-state';

/**
 * Origin of the API. Inlined by Vite at build time: the frontend is served as static files from a
 * bucket (ADR 0004), with no server left to proxy anything at runtime.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

/** How long a read is waited for: a cold start of the API and a slow network, with room to spare. */
const READ_TIMEOUT_MS = 30_000;

export interface ApiOptions {
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
}

/** One request, told apart from no answer at all. A body that is not JSON reads as `null`. */
export type Answer =
  | { readonly reached: false; readonly cause: 'cut' | 'timeout' }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

export const baseUrlOf = (options: ApiOptions): string => options.baseUrl ?? API_BASE_URL;

/**
 * `fetch` rejects only when nothing came back — a cut connection, a server out of reach, or one
 * that took longer than `timeoutMs`, its body included — and a response that is not JSON is not an
 * error of the transport: it is a body no guard accepts.
 */
export async function ask(
  options: ApiOptions,
  path: string,
  init: RequestInit = {},
  timeoutMs: number = READ_TIMEOUT_MS,
): Promise<Answer> {
  const send = options.fetch ?? fetch;
  const signal = options.timeout?.(timeoutMs) ?? AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await send(`${baseUrlOf(options)}${path}`, { ...init, signal });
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
