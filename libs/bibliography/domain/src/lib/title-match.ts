import { similarity } from '@pick-a-book/shared-text-match';

import type { CatalogRecord } from './catalog-record.js';
import type { TitleReading } from './read-book.js';
import { comparableForms, titleScore } from './title-forms.js';

/**
 * How a record's title answers the reading: `full` when the whole title, or every segment of it,
 * is found in the record; `partial` when a segment is found and something else read — another
 * segment, the volume — is explained neither by the title nor by the context (research.md §5.5).
 */
export type TitleMatch = 'none' | 'full' | 'partial';

/**
 * The title score of a record and how it matches: the whole title read first, then each segment,
 * then — for a volume read with its number — the record's series.
 */
export function titleMatchOf(
  read: TitleReading,
  record: CatalogRecord,
  threshold: number,
): { score: number; match: TitleMatch } {
  const found = textMatchOf(read, record, threshold);
  return found.match === 'full' && !isVolumeExplained(read, record, threshold)
    ? { score: found.score, match: 'partial' }
    : found;
}

/**
 * Whether the record carries the volume read, when one was: as its number, or written after the
 * title read — « Dune : tome 2 », not « Naruto : l'intégrale. Tome 5 », a volume of another series.
 */
function isVolumeExplained(read: TitleReading, record: CatalogRecord, threshold: number): boolean {
  const { segments, volume } = read;
  if (volume === undefined || volume === record.context.volume) {
    return true;
  }
  return [segments.join(' '), ...segments]
    .flatMap((title) => [`${title} ${volume}`, `${title} tome ${volume}`])
    .some((title) => titleScore(title, record) >= threshold);
}

/** How the text read matches, the volume left out of its segments. */
function textMatchOf(
  read: TitleReading,
  record: CatalogRecord,
  threshold: number,
): { score: number; match: TitleMatch } {
  const whole = titleScore(read.segments.join(' '), record);
  if (whole >= threshold) {
    return { score: whole, match: 'full' };
  }

  const bySegment = read.segments.map((segment) => titleScore(segment, record));
  const inTitle = foundAmong(read.segments, bySegment, record, threshold);
  if (inTitle !== undefined) {
    return inTitle;
  }

  const series = record.context.series;
  if (series !== undefined && read.volume !== undefined && read.volume === record.context.volume) {
    const bySeries = read.segments.map((segment) => contextScore(segment, series));
    const inSeries = foundAmong(read.segments, bySeries, record, threshold);
    if (inSeries !== undefined) {
      return inSeries;
    }
  }

  return { score: Math.max(whole, ...bySegment), match: 'none' };
}

/** The best segment, when one reaches the threshold, and whether the others are explained. */
function foundAmong(
  segments: readonly string[],
  scores: readonly number[],
  record: CatalogRecord,
  threshold: number,
): { score: number; match: TitleMatch } | undefined {
  const best = Math.max(0, ...scores);
  if (best < threshold) {
    return undefined;
  }
  const rest = segments.filter((_segment, index) => (scores.at(index) ?? 0) < threshold);
  return { score: best, match: explainedByContext(rest, record, threshold) ? 'full' : 'partial' };
}

/** Whether each segment left is found in the series, collection or publisher of the record. */
function explainedByContext(
  segments: readonly string[],
  record: CatalogRecord,
  threshold: number,
): boolean {
  const { series, collection, publisher } = record.context;
  const context = [series, collection, publisher].filter((value) => value !== undefined);
  return segments.every((segment) =>
    context.some((value) => contextScore(segment, value) >= threshold),
  );
}

/** How alike a read segment and a value of a record's context are, under their title forms. */
export function contextScore(segment: string, value: string): number {
  let best = 0;
  for (const read of comparableForms(segment)) {
    for (const written of comparableForms(value)) {
      best = Math.max(best, similarity(read, written));
    }
  }
  return best;
}
