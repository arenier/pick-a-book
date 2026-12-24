import type { CatalogRecord } from './catalog-record.js';
import type { CatalogRecordId } from './catalog-record-id.js';

export const FULL_RECORD_REPOSITORY_PORT = 'FullRecordRepositoryPort';

/**
 * The full records fetched for books confirmed on a light one (specs/004-bibliographic-enrichment,
 * FR-008), by their identifier: every book that retains a record shares it. Kept apart from the
 * attempts, which say what each verdict rested on and are never rewritten.
 */
export interface FullRecordRepositoryPort {
  find(id: CatalogRecordId): Promise<CatalogRecord | undefined>;
  /** Keeps the first one saved: a second save of the same record changes nothing. */
  save(record: CatalogRecord): Promise<void>;
}
