import type { Result } from '@pick-a-book/shared-result';

import type { CatalogName } from './catalog-name.js';
import type { CatalogQuery } from './catalog-query.js';
import type { CatalogRecord } from './catalog-record.js';
import type { CatalogRecordId } from './catalog-record-id.js';
import type { CatalogUnavailable } from './catalog-unavailable.error.js';

export const BIBLIOGRAPHIC_CATALOG_PORT = 'BibliographicCatalogPort';

/** The records one query found. Empty is not a failure: it is « nothing found ». */
export interface CatalogPage {
  readonly records: readonly CatalogRecord[];
}

/**
 * The bibliographic catalogue that judges a reconciliation — the BnF (ADR 0014). An adapter runs
 * one query and never decides to stop: the cascade belongs to the application (research.md §6).
 */
export interface BibliographicCatalogPort {
  /** Kept with every attempt, so that a result says where it comes from (FR-017). */
  readonly name: CatalogName;
  /** `signal` lets the application impose its deadline without the adapter reading a clock. */
  search(
    query: CatalogQuery,
    signal: AbortSignal,
  ): Promise<Result<CatalogPage, CatalogUnavailable>>;
  /**
   * One record whole, by its identifier; `undefined` when the catalogue no longer has it. For a
   * book confirmed on a light record: it never takes part in a verdict.
   */
  findFull(
    id: CatalogRecordId,
    signal: AbortSignal,
  ): Promise<Result<CatalogRecord | undefined, CatalogUnavailable>>;
}
