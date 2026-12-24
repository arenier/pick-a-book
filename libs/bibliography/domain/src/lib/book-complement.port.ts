import type { Result } from '@pick-a-book/shared-result';

import type { ComplementVolume } from './book-complement.js';
import type { CatalogRecord } from './catalog-record.js';
import type { ComplementUnavailable } from './complement-unavailable.error.js';

export const BOOK_COMPLEMENT_PORT = 'BookComplementPort';

/**
 * A source that completes a confirmed book — Google Books (ADR 0014) —, apart from the catalogue
 * that judges it. It answers volumes that may be the book; `matchComplement` says which one is.
 */
export interface BookComplementPort {
  /** `signal` lets the application impose its deadline without the adapter reading a clock. */
  find(
    record: CatalogRecord,
    signal: AbortSignal,
  ): Promise<Result<readonly ComplementVolume[], ComplementUnavailable>>;
}
