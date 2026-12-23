import type { CatalogUnavailable } from '@pick-a-book/bibliography-domain';
import type { Result } from '@pick-a-book/shared-result';

/** Why the catalogue failed, or `ok`: one value to assert on, with no condition in the test. */
export const causeOf = (result: Result<unknown, CatalogUnavailable>) =>
  result.ok ? 'ok' : result.error.cause;
