import type { Result } from '@pick-a-book/shared-result';

import type { AuthorityId } from './authority-id.js';
import type { CatalogUnavailable } from './catalog-unavailable.error.js';

export const AUTHORITY_PORT = 'AuthorityPort';

/**
 * The authority records of the catalogue's authors, asked only when a record's title matches and
 * its author does not (research.md §5.4). A failure is no « non vérifié »: the record is set
 * aside, as it would have been without the check.
 */
export interface AuthorityPort {
  /** The other names an author is known by: transliterations, pseudonyms, first-name variants. */
  rejectedForms(
    id: AuthorityId,
    signal: AbortSignal,
  ): Promise<Result<readonly string[], CatalogUnavailable>>;
}
