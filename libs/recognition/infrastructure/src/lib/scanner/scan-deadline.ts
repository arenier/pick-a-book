import { ShelfScanFailed } from '@pick-a-book/recognition-domain';

/**
 * How long a provider is given to read a photo, its whole answer included: over three times the
 * median of the slowest one (27 s, docs/decisions/0001). It stays under the 2 min the web waits,
 * so that the user hears of the failure, and far under the 5 min lease of an attempt
 * (`ATTEMPT_LEASE_MS`), so that a second analysis never starts while this one is still billed.
 */
export const DEFAULT_SCAN_TIMEOUT_MS = 90_000;

/** The failure of a provider that outlasted its deadline, told apart from one that answered wrong. */
export function scanTimedOut(provider: string, timeoutMs: number, cause: unknown): ShelfScanFailed {
  return new ShelfScanFailed(`${provider} did not answer within ${timeoutMs} ms`, { cause });
}
