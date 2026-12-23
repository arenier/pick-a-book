import { ShelfScanFailed } from '@pick-a-book/recognition-domain';

/**
 * How long a provider is given to read a photo, its whole answer included: over three times the
 * median measured (27 s, docs/decisions/0001, nine photos: to be revised on production logs). Under
 * the 2 min the web waits, so that the user hears of the failure, and well under the 5 min lease of
 * an attempt (`ATTEMPT_LEASE_MS`), so that no analysis is still awaited when the lease lets another
 * start. Whether the provider bills a call given up on is not known.
 */
export const DEFAULT_SCAN_TIMEOUT_MS = 90_000;

/** The signal that ends a wait of `ms`: the real clock, which a spec replaces. */
export const signalAfter = (ms: number): AbortSignal => AbortSignal.timeout(ms);

/** The failure of a provider that outlasted its deadline, told apart from one that answered wrong. */
export function scanTimedOut(provider: string, timeoutMs: number, cause: unknown): ShelfScanFailed {
  return new ShelfScanFailed(`${provider} did not answer within ${timeoutMs} ms`, { cause });
}
