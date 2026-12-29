import { areWireBooks, toDetectedBook, type WireBook } from '../model/detected-book';
import { makeThumbnail as makeBrowserThumbnail } from '../model/make-thumbnail';
import type { UploadFailure } from '../model/upload-failure';
import type { UploadState } from '../model/upload-state';
import { API_ROOT, ask, codeOf, isRecord } from './http';
import { awaitLostScan, isLost, pauseFor } from './lost-scan';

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

/** How long one read of a lost analysis is waited for: a silent one must not use up the rest. */
const LOST_READ_TIMEOUT_MS = 10_000;

export interface SubmitOptions {
  readonly fetch?: typeof fetch;
  /** Gives the signal that ends a wait of `ms`; injected by the specs, the browser's otherwise. */
  readonly timeout?: (ms: number) => AbortSignal;
  /** Waits between two reads of an analysis whose answer was lost; injected by the specs. */
  readonly pause?: (ms: number) => Promise<void>;
  /** Told once the photo is stored, before its analysis: sent again, it would be stored twice. */
  readonly onStored?: () => void;
  /** Makes the smaller image sent along with the photo; the browser's, unless a spec hands one in. */
  readonly makeThumbnail?: (photo: File) => Promise<Blob | undefined>;
}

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
    `${API_ROOT}/shelf-photos`,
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

  options.onStored?.();

  return scanStoredPhoto(stored.body.id, options);
}

/** The second request: reads the photo kept under `id`. */
async function scanStoredPhoto(id: string, options: SubmitOptions): Promise<UploadState> {
  const send = options.fetch ?? fetch;
  const url = `${API_ROOT}/shelf-photos/${encodeURIComponent(id)}`;
  // One deadline for the analysis, however its end is learnt.
  const deadline = timeoutOf(options, SCAN_TIMEOUT_MS);
  const scanned = await ask(send, `${url}/scan`, { method: 'POST' }, deadline);
  if (!scanned.reached) {
    return failure(scanned.cause === 'timeout' ? 'overdue' : 'cutOff');
  }
  if (isLost(scanned)) {
    const end = await awaitLostScan(
      async () =>
        ask(send, url, {}, AbortSignal.any([deadline, timeoutOf(options, LOST_READ_TIMEOUT_MS)])),
      deadline,
      options.pause ?? pauseFor,
    );

    return end.kind === 'completed' ? succeeded(id, end.books) : failure(end.kind);
  }
  if (scanned.status === 502) {
    return failure('upstream');
  }
  if (scanned.status === 429) {
    return failure(scanFailureOfTooManyRequests(scanned.body));
  }
  if (scanned.status !== 200 || !isScanResult(scanned.body)) {
    return failure('analysisUnexpected');
  }

  return succeeded(id, scanned.body.books);
}

const timeoutOf = (options: SubmitOptions, ms: number): AbortSignal =>
  options.timeout?.(ms) ?? AbortSignal.timeout(ms);

/**
 * Three different 429 (specs/002-upload-history, research.md §10): the daily cap on analyses, which
 * keeps the photo, the daily cap on uploads, which does not (FR-017), and the limit by source,
 * which asks for a minute. Only the `code` tells them apart,
 * never the `message`; a 429 without a code this front knows is unexpected.
 */
function failureOfTooManyRequests(body: unknown): UploadFailure {
  const code = codeOf(body);
  if (code === 'DAILY_UPLOAD_QUOTA_EXCEEDED') {
    return 'dailyUploadQuota';
  }

  return code === 'TOO_MANY_REQUESTS' ? 'rateLimited' : 'unexpected';
}

/** The same for the analysis: by then the photo is kept. */
function scanFailureOfTooManyRequests(body: unknown): UploadFailure {
  const code = codeOf(body);
  if (code === 'DAILY_SCAN_QUOTA_EXCEEDED') {
    return 'dailyQuota';
  }

  return code === 'TOO_MANY_REQUESTS' ? 'analysisRateLimited' : 'analysisUnexpected';
}

function succeeded(scanId: string, books: readonly WireBook[]): UploadState {
  return { status: 'success', scanId, books: books.map((book) => toDetectedBook(book)) };
}

function failure(kind: UploadFailure): UploadState {
  return { status: 'error', failure: kind };
}

// The JSON of a response is `unknown` until proven otherwise: guards, never a cast.

function isStoredPhoto(value: unknown): value is { readonly id: string } {
  return isRecord(value) && typeof value['id'] === 'string';
}

function isScanResult(value: unknown): value is { readonly books: readonly WireBook[] } {
  return isRecord(value) && areWireBooks(value['books']);
}
