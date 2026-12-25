/** Where the API answers: at the address of the page, which relays it (ADR 0016). */
export const API_ROOT = '/api';

export type Answer =
  | { readonly reached: false; readonly cause: 'cut' | 'timeout' }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

/**
 * One request, told apart from no answer at all: `fetch` rejects only when nothing came
 * back — a cut connection, a server out of reach, or one that had not answered, body
 * included, when `signal` fired. A body that is not JSON reads as `null`, which no guard below accepts.
 */
export async function ask(
  send: typeof fetch,
  url: string,
  init: RequestInit,
  signal: AbortSignal,
): Promise<Answer> {
  let response: Response;
  try {
    response = await send(url, { ...init, signal });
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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The stable `code` an error body carries — never its `message`. */
export function codeOf(body: unknown): string | undefined {
  return isRecord(body) && typeof body['code'] === 'string' ? body['code'] : undefined;
}
