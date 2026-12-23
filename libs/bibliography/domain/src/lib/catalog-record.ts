import { err, ok, type Result } from '@pick-a-book/shared-result';

import { AuthorityId } from './authority-id.js';
import { CatalogRecordId } from './catalog-record-id.js';
import { InvalidValue } from './invalid-value.error.js';

/** Main authors wrote the work; secondary ones illustrated, translated, adapted it. */
export type AuthorRole = 'main' | 'secondary';

/** The shape a record arrives in: kept as received, for the error analysis (research.md §9). */
export type RecordFormat = 'unimarc' | 'dublin-core';

export interface RecordAuthor {
  /** As the catalogue writes it, often « Surname, First name ». */
  readonly name: string;
  readonly role: AuthorRole;
  readonly authorityId?: AuthorityId;
}

/** What explains a read segment the title does not hold (research.md §5.5). */
export interface RecordContext {
  readonly series?: string;
  /**
   * Set when the record names its series within its title only: that field may as well hold the
   * volume's own title, so the series explains a reading but never joins two numbers.
   */
  readonly isSeriesFromTitle?: true;
  readonly volume?: number;
  readonly collection?: string;
  readonly publisher?: string;
}

/** A record's fields as an adapter reads them, before they are proven. */
export interface CatalogRecordFields {
  readonly id: string;
  readonly title: string;
  readonly titleComplement?: string;
  readonly authors: readonly {
    readonly name: string;
    readonly role: AuthorRole;
    readonly authorityId?: string;
  }[];
  readonly context: RecordContext;
  readonly raw: string;
  readonly format: RecordFormat;
}

/**
 * A record as the catalogue describes it, read whole (research.md §5.2). `raw` and `format` are
 * kept with the attempt and never read by the matching rule.
 */
export class CatalogRecord {
  private constructor(
    readonly id: CatalogRecordId,
    readonly title: string,
    readonly titleComplement: string | undefined,
    readonly authors: readonly RecordAuthor[],
    readonly context: RecordContext,
    readonly raw: string,
    readonly format: RecordFormat,
  ) {}

  static of(fields: CatalogRecordFields): Result<CatalogRecord, InvalidValue> {
    const id = CatalogRecordId.of(fields.id);
    if (!id.ok) {
      return id;
    }
    const title = fields.title.trim();
    if (title.length === 0) {
      return err(new InvalidValue(`CatalogRecord: record ${id.value.value} has no title`));
    }
    const volume = fields.context.volume;
    if (volume !== undefined && (!Number.isInteger(volume) || volume < 0)) {
      return err(new InvalidValue(`CatalogRecord: volume is not an integer >= 0 (${volume})`));
    }

    const authors: RecordAuthor[] = [];
    for (const author of fields.authors) {
      const name = author.name.trim();
      if (name.length === 0) {
        return err(
          new InvalidValue(`CatalogRecord: record ${id.value.value} has a nameless author`),
        );
      }
      if (author.authorityId === undefined) {
        authors.push({ name, role: author.role });
        continue;
      }
      const authorityId = AuthorityId.of(author.authorityId);
      if (!authorityId.ok) {
        return authorityId;
      }
      authors.push({ name, role: author.role, authorityId: authorityId.value });
    }

    return ok(
      new CatalogRecord(
        id.value,
        title,
        complementOf(fields.titleComplement),
        authors,
        fields.context,
        fields.raw,
        fields.format,
      ),
    );
  }
}

/** A complement is kept only when it says something. */
function complementOf(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  return trimmed === undefined || trimmed.length === 0 ? undefined : trimmed;
}
