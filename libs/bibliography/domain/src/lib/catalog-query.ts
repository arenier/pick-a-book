import { err, ok, type Result } from '@pick-a-book/shared-result';

import { InvalidValue } from './invalid-value.error.js';

/**
 * How much of a record the catalogue sends back: `full` for the whole record, `light` for the few
 * fields the author-only step needs over many records (research.md §6).
 */
export type CatalogFormat = 'full' | 'light';

/** The most records one query may ask for: the author-only step asks for that many. */
const MAX_RECORDS = 100;

/**
 * One query to the catalogue — one step of the cascade, never the cascade itself (ADR 0014). It
 * names a title, an author, or both: the author-only step has no title.
 */
export class CatalogQuery {
  private constructor(
    readonly title: string | undefined,
    readonly author: string | undefined,
    readonly maxRecords: number,
    readonly format: CatalogFormat,
  ) {}

  static of(raw: {
    title?: string;
    author?: string;
    maxRecords: number;
    format: CatalogFormat;
  }): Result<CatalogQuery, InvalidValue> {
    const title = presentOrUndefined(raw.title);
    const author = presentOrUndefined(raw.author);
    if (title === undefined && author === undefined) {
      return err(new InvalidValue('CatalogQuery: needs a title, an author, or both'));
    }
    if (!Number.isInteger(raw.maxRecords) || raw.maxRecords < 1 || raw.maxRecords > MAX_RECORDS) {
      return err(
        new InvalidValue(
          `CatalogQuery: maxRecords outside [1, ${MAX_RECORDS}] (${raw.maxRecords})`,
        ),
      );
    }

    return ok(new CatalogQuery(title, author, raw.maxRecords, raw.format));
  }
}

/** A trimmed value, or `undefined` when it is absent or blank. */
function presentOrUndefined(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed === undefined || trimmed.length === 0 ? undefined : trimmed;
}
