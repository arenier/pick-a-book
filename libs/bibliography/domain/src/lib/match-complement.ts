import { bookComplementOf, type BookComplement, type ComplementVolume } from './book-complement.js';
import { CatalogRecord } from './catalog-record.js';
import { matchBook } from './match-book.js';
import type { MatchingSettings } from './matching-settings.js';
import { naturalName } from './natural-name.js';
import { ReadBook } from './read-book.js';

/**
 * The complement of a confirmed book among the volumes a source answered, by the rule of the
 * reconciliation (specs/004-bibliographic-enrichment, FR-014): the BnF record stands for the
 * reading, the volumes for the records. Only a volume the rule confirms alone counts — nobody is
 * asked to choose.
 */
export function matchComplement(
  record: CatalogRecord,
  volumes: readonly ComplementVolume[],
  settings: MatchingSettings,
): BookComplement | undefined {
  const reading = readingOf(record);
  if (reading === undefined) {
    return undefined;
  }
  const complements = new Map<string, BookComplement>();
  const candidates: CatalogRecord[] = [];
  for (const [rank, volume] of volumes.entries()) {
    const complement = bookComplementOf(volume);
    const candidate = candidateOf(volume, rank, reading.volume);
    if (complement !== undefined && candidate !== undefined) {
      complements.set(candidate.id.value, complement);
      candidates.push(candidate);
    }
  }
  const outcome = matchBook(reading, candidates, settings);
  return outcome.verdict === 'confirmed'
    ? complements.get(outcome.retained.record.id.value)
    : undefined;
}

/** The record as a spine would say it. One that names nobody is not enough to go by. */
function readingOf(record: CatalogRecord): ReadBook | undefined {
  const authors = record.authors
    .filter(({ role }) => role === 'main')
    .map(({ name }) => naturalName(name));
  if (authors.length === 0) {
    return undefined;
  }
  const { volume } = record.context;
  const title = volume === undefined ? record.title : `${record.title} (tome ${volume})`;
  const reading = ReadBook.of(title, authors.join(' / '));
  return reading.ok ? reading.value : undefined;
}

/**
 * A volume in the shape the rule compares, or `undefined` when its title states another volume
 * than the record's: for the reconciliation a number nobody read is no contradiction, but here the
 * record would have given it. `rank` is all that identifies it: the source's own identifier is not
 * even read (FR-011).
 */
function candidateOf(
  { title, subtitle, authors }: ComplementVolume,
  rank: number,
  volumeExpected: number | undefined,
): CatalogRecord | undefined {
  const read = ReadBook.of(title);
  if (!read.ok) {
    return undefined;
  }
  const { segments, volume, isVolumeGuessed } = read.value;
  const isStated = volume !== undefined && !isVolumeGuessed;
  if (isStated && volume !== volumeExpected) {
    return undefined;
  }
  const candidate = CatalogRecord.of({
    id: `volume:${rank}`,
    title: isStated ? segments.join(' ') : title,
    ...(subtitle === undefined ? {} : { titleComplement: subtitle }),
    authors: authors.filter((name) => name.trim() !== '').map((name) => ({ name, role: 'main' })),
    context: isStated ? { volume } : {},
    raw: '',
    format: 'unimarc',
  });
  return candidate.ok ? candidate.value : undefined;
}
