import { nameScore, type RejectedForms } from './author-forms.js';
import type { CatalogRecord } from './catalog-record.js';
import { haveSameVolume, mainAuthors, sameWork, type VolumeGuard } from './group-by-work.js';
import type { MatchingSettings } from './matching-settings.js';
import type { ReadBook } from './read-book.js';

/** What the reading says of a record beyond its score. */
export interface ReadingRules {
  readonly namesMainAuthors: (record: CatalogRecord) => boolean;
  readonly carriesVolumeRead: (record: CatalogRecord) => boolean;
  /**
   * Whether the reading is one record and not the other, numbered otherwise under the same title
   * (research.md §5.6): it names every main author of the one and nobody else, but not every main
   * author of the other, nor its number.
   */
  readonly designates: (one: CatalogRecord, other: CatalogRecord) => boolean;
}

export function readingRules(
  read: ReadBook,
  settings: MatchingSettings,
  rejectedForms: RejectedForms,
  guard: VolumeGuard,
): ReadingRules {
  const namesMainAuthors = (record: CatalogRecord) =>
    areMainAuthorsRead(record, read, settings, rejectedForms);
  const carriesVolumeRead = (record: CatalogRecord) =>
    read.volume !== undefined && record.context.volume === read.volume;
  const namesNobodyElse = (record: CatalogRecord) =>
    read.names.every((name) =>
      mainAuthors(record).some(
        (author) => nameScore(name, author, rejectedForms) >= settings.fields.authorThreshold,
      ),
    );
  return {
    namesMainAuthors,
    carriesVolumeRead,
    designates: (one, other) =>
      !haveSameVolume(one, other) &&
      namesMainAuthors(one) &&
      namesNobodyElse(one) &&
      !namesMainAuthors(other) &&
      !carriesVolumeRead(other) &&
      sameWork(one, other, settings) &&
      !guard(one, other),
  };
}

/** Whether the reading names every main author of a record, which has at least one. */
function areMainAuthorsRead(
  record: CatalogRecord,
  read: ReadBook,
  settings: MatchingSettings,
  rejectedForms: RejectedForms,
): boolean {
  const main = mainAuthors(record);
  return (
    main.length > 0 &&
    main.every((author) =>
      read.names.some(
        (name) => nameScore(name, author, rejectedForms) >= settings.fields.authorThreshold,
      ),
    )
  );
}
