import type { DetectedBook } from '../model/detected-book';
import { makeThumbnail as makeBrowserThumbnail } from '../model/make-thumbnail';
import type { UploadFailure } from '../model/upload-failure';
import type { UploadState } from '../model/upload-state';

/**
 * Origin of the API. Inlined by Vite at build time: the frontend is served as static files
 * from a bucket (ADR 0004), with no server left to proxy anything at runtime.
 */
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

/**
 * How long the upload is waited for: 20 MB, the heaviest photo accepted, at about 1 Mbit/s. A photo
 * from a phone weighs far less, and goes through a much weaker network in that time.
 */
const STORE_TIMEOUT_MS = 180_000;

/**
 * How long the analysis is waited for: over four times its median (27 s, docs/decisions/0001).
 * The photo is kept, and its analysis may still end on the server after that.
 */
const SCAN_TIMEOUT_MS = 120_000;

export interface SubmitOptions {
  readonly baseUrl?: string;
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
  /** Makes the smaller image sent along with the photo; the browser's, unless a spec hands one in. */
  readonly makeThumbnail?: (photo: File) => Promise<Blob | undefined>;
}

type Answer =
  | { readonly reached: false; readonly cause: 'cut' | 'timeout' }
  | { readonly reached: true; readonly status: number; readonly body: unknown };

/**
 * Sends a shelf photo and resolves with what the screen should show next — never rejects.
 *
 * Two requests behind one call (research.md §7): `POST /shelf-photos` keeps the photo and
 * answers with its id, then `POST /shelf-photos/{id}/scan` reads it. The screen does not
 * know there are two; it gets a result or the kind of failure, which it words itself (FR-006):
 * none depends on the technical text a response carries.
 */
export async function submitShelfPhoto(
  photo: File,
  options: SubmitOptions = {},
): Promise<UploadState> {
  const baseUrl = options.baseUrl ?? API_BASE_URL;
  const send = options.fetch ?? fetch;

  const form = new FormData();
  form.append('photo', photo);
  // No thumbnail is not a failure: the photo goes up without one (specs/002-upload-history,
  // research.md §5), and the history shows a neutral indicator in its place.
  const thumbnail = await (options.makeThumbnail ?? makeBrowserThumbnail)(photo);
  if (thumbnail !== undefined) {
    form.append('thumbnail', thumbnail, 'thumbnail.jpg');
  }

  const stored = await ask(
    send,
    `${baseUrl}/shelf-photos`,
    { method: 'POST', body: form },
    timeoutOf(options, STORE_TIMEOUT_MS),
  );
  if (!stored.reached) {
    return failure('offline');
  }
  if (stored.status === 400 || stored.status === 413) {
    return failure('refused');
  }
  if (stored.status === 429) {
    return failure(failureOfTooManyRequests(stored.body));
  }
  if (stored.status !== 201 || !isStoredPhoto(stored.body)) {
    return failure('unexpected');
  }

  return scanStoredPhoto(stored.body.id, baseUrl, options);
}

/** The second request: reads the photo kept under `id`. */
async function scanStoredPhoto(
  id: string,
  baseUrl: string,
  options: SubmitOptions,
): Promise<UploadState> {
  const send = options.fetch ?? fetch;
  const scanUrl = `${baseUrl}/shelf-photos/${encodeURIComponent(id)}/scan`;
  const scanned = await ask(send, scanUrl, { method: 'POST' }, timeoutOf(options, SCAN_TIMEOUT_MS));
  if (!scanned.reached) {
    return failure(scanned.cause === 'timeout' ? 'overdue' : 'offline');
  }
  if (scanned.status === 502) {
    return failure('upstream');
  }
  if (scanned.status === 429) {
    return failure(failureOfTooManyRequests(scanned.body));
  }
  if (scanned.status !== 200 || !isScanResult(scanned.body)) {
    return failure('unexpected');
  }

  return succeeded(id, scanned.body.books);
}

const timeoutOf = (options: SubmitOptions, ms: number): AbortSignal =>
  options.timeout?.(ms) ?? AbortSignal.timeout(ms);

/**
 * One request, told apart from no answer at all: `fetch` rejects only when nothing came
 * back — a cut connection, a server out of reach, or one that had not answered, body
 * included, when `signal` fired. A body that is not JSON reads as `null`, which no guard below accepts.
 */
async function ask(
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

/**
 * Three different 429 (specs/002-upload-history, research.md §10): the daily cap on analyses, which
 * keeps the photo, the daily cap on uploads, which does not (FR-017), and the limit by source,
 * which asks for a minute. Only the `code` tells them apart,
 * never the `message`; a 429 without a code this front knows is unexpected.
 */
function failureOfTooManyRequests(body: unknown): UploadFailure {
  if (!hasErrorCode(body)) {
    return 'unexpected';
  }
  if (body.code === 'DAILY_SCAN_QUOTA_EXCEEDED') {
    return 'dailyQuota';
  }
  if (body.code === 'DAILY_UPLOAD_QUOTA_EXCEEDED') {
    return 'dailyUploadQuota';
  }

  return body.code === 'TOO_MANY_REQUESTS' ? 'rateLimited' : 'unexpected';
}

function succeeded(scanId: string, books: readonly WireBook[]): UploadState {
  return { status: 'success', scanId, books: books.map((book) => toDetectedBook(book)) };
}

function failure(kind: UploadFailure): UploadState {
  return { status: 'error', failure: kind };
}

interface WireBook {
  readonly author?: unknown;
  readonly title: string;
  readonly confidence: number;
}

// The JSON of a response is `unknown` until proven otherwise: guards, never a cast.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function hasErrorCode(value: unknown): value is { readonly code: string } {
  return isRecord(value) && typeof value['code'] === 'string';
}

function isStoredPhoto(value: unknown): value is { readonly id: string } {
  return isRecord(value) && typeof value['id'] === 'string';
}

function isWireBook(value: unknown): value is WireBook {
  return (
    isRecord(value) &&
    typeof value['title'] === 'string' &&
    typeof value['confidence'] === 'number' &&
    (value['author'] === undefined || typeof value['author'] === 'string')
  );
}

function isScanResult(value: unknown): value is { readonly books: readonly WireBook[] } {
  return (
    isRecord(value) &&
    Array.isArray(value['books']) &&
    value['books'].every((book: unknown) => isWireBook(book))
  );
}

function toDetectedBook(book: WireBook): DetectedBook {
  return {
    author: typeof book.author === 'string' ? book.author : undefined,
    title: book.title,
    confidence: book.confidence,
  };
}
