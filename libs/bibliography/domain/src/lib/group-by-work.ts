import { similarity } from '@pick-a-book/shared-text-match';

import { nameForms } from './author-forms.js';
import type { CatalogRecord, RecordAuthor } from './catalog-record.js';
import type { MatchingSettings } from './matching-settings.js';
import type { ReadBook } from './read-book.js';
import {
  formsSimilarity,
  haveSameNumbers,
  recordTitles,
  titleScore,
  withoutArticle,
  withoutSubtitle,
} from './title-forms.js';

/** What the grouping needs of a record the matching rule kept. */
export interface Ranked {
  readonly record: CatalogRecord;
  readonly score: number;
}

/** Best score first; equal scores by the smallest ARK, never by the order of the answer. */
export function byScoreThenArk(left: Ranked, right: Ranked): number {
  const leftArk = left.record.id.value;
  const rightArk = right.record.id.value;
  // Code-point order, not `localeCompare`: the order must not depend on the server's locale.
  return right.score - left.score || (leftArk < rightArk ? -1 : leftArk > rightArk ? 1 : 0);
}

/**
 * The records left once a series alone is set aside for one of its volumes (FR-019): the volume
 * answers the reading, the series is not one more candidate. Only when the reading says more than
 * the series — « La Peste » is also the name of a manga's series, and must not lose the novel.
 */
export function withoutSeriesAlone<T extends Ranked>(
  matching: readonly T[],
  read: ReadBook,
  settings: MatchingSettings,
): T[] {
  const threshold = settings.fields.titleThreshold;
  const seriesRead = matching
    .filter((ranked) => isVolumeRead(ranked.record, read, threshold))
    .map((ranked) => ranked.record.context.series)
    .filter((series) => series !== undefined);
  return matching.filter(
    (ranked) =>
      ranked.record.context.volume !== undefined ||
      !seriesRead.some((series) => titleScore(series, ranked.record) >= threshold),
  );
}

/** Whether the reading names the record's series, and the volume by its number or its own title. */
function isVolumeRead(record: CatalogRecord, read: ReadBook, threshold: number): boolean {
  const { series, volume } = record.context;
  if (series === undefined) {
    return false;
  }
  const beyondSeries = read.segments.filter(
    (segment) => formsSimilarity(segment, series) < threshold,
  );
  if (beyondSeries.length === read.segments.length) {
    return false;
  }
  return (
    (volume !== undefined && volume === read.volume) ||
    beyondSeries.some((segment) => titleScore(segment, record) >= threshold)
  );
}

/** Whether two records of one title must stay two works, whatever the authors. */
export type VolumeGuard = (left: CatalogRecord, right: CatalogRecord) => boolean;

/**
 * The guard of a page: the numbers that tell two volumes apart, and a record with no number beside
 * two volumes of its title — it is one of them, and must not hide it. `page` holds every record
 * whose title answers the reading, a volume the number read set aside included: it still shows that
 * the title has several.
 */
export function volumeGuardOf(
  page: readonly CatalogRecord[],
  settings: MatchingSettings,
): VolumeGuard {
  const { titleThreshold } = settings.fields;
  const volumes = new Set(
    page.filter((record) => page.some((other) => areTwoVolumes(record, other, settings))),
  );
  const isBareBesideVolume = (left: CatalogRecord, right: CatalogRecord) =>
    left.context.volume === undefined && volumes.has(right);
  return (left, right) =>
    areVolumesApart(left, right, titleThreshold) ||
    isBareBesideVolume(left, right) ||
    isBareBesideVolume(right, left);
}

/**
 * Records grouped by work, by our rule and never by the catalogue's work identifier (FR-007): the
 * same title, a main author of one among the authors of the other, the same numbers, and no volume
 * that tells them apart — nor from any record already in the work: an edition that resembles two
 * volumes of a series must not join them. Two records numbered otherwise need the same main
 * authors: the number may be all that tells an adaptation, or an anonymous homonym, from the work.
 */
export function groupByWork<T extends Ranked>(
  matching: readonly T[],
  settings: MatchingSettings,
  guard: VolumeGuard,
): T[][] {
  const { authorThreshold } = settings.fields;
  const works: T[][] = [];
  for (const ranked of matching.toSorted(byScoreThenArk)) {
    const work = works.find(
      (members) =>
        members.some((member) => sameWork(member.record, ranked.record, settings)) &&
        members.every(
          (member) =>
            !guard(member.record, ranked.record) &&
            (haveSameVolume(member.record, ranked.record) ||
              haveSameMainAuthors(member.record, ranked.record, authorThreshold)),
        ),
    );
    if (work === undefined) {
      works.push([ranked]);
    } else {
      work.push(ranked);
    }
  }
  return works;
}

/** Whether two records carry one number, or neither carries any. */
export function haveSameVolume(left: CatalogRecord, right: CatalogRecord): boolean {
  return left.context.volume === right.context.volume;
}

/** Whether two records have the same title and an author in common, whatever their numbers. */
export function sameWork(
  left: CatalogRecord,
  right: CatalogRecord,
  settings: MatchingSettings,
): boolean {
  const { titleThreshold, authorThreshold } = settings.fields;
  return sameTitle(left, right, titleThreshold) && sameAuthor(left, right, authorThreshold);
}

/** Whether two numbered records would be one work, were it not for their numbers. */
function areTwoVolumes(
  left: CatalogRecord,
  right: CatalogRecord,
  settings: MatchingSettings,
): boolean {
  return (
    left.context.volume !== undefined &&
    right.context.volume !== undefined &&
    areVolumesApart(left, right, settings.fields.titleThreshold) &&
    sameWork(left, right, settings)
  );
}

/**
 * Whether their numbers make two records two works (research.md §5.6). The catalogue numbers the
 * volumes of a series and the books of a collection in one field: a number tells apart two volumes
 * that share the name of their series, not two editions of a book that has a title of its own.
 */
function areVolumesApart(left: CatalogRecord, right: CatalogRecord, threshold: number): boolean {
  if (haveSameVolume(left, right)) {
    return false;
  }
  return (
    isNamedAfterSeries(left, threshold) ||
    isNamedAfterSeries(right, threshold) ||
    areInOneSeries(left, right, threshold)
  );
}

/** Whether a numbered record has only the name of its series for a title, or may have. */
function isNamedAfterSeries(record: CatalogRecord, threshold: number): boolean {
  const { series, isSeriesFromTitle = false, volume } = record.context;
  if (volume === undefined) {
    return false;
  }
  return (
    series === undefined ||
    isSeriesFromTitle ||
    recordTitles(record).some((title) => isSameSeries(title, series, threshold))
  );
}

function areInOneSeries(left: CatalogRecord, right: CatalogRecord, threshold: number): boolean {
  return (
    left.context.series !== undefined &&
    right.context.series !== undefined &&
    isSameSeries(left.context.series, right.context.series, threshold)
  );
}

/** A series may carry its statement of responsibility: « Œuvres complètes / d'Albert Camus ». */
function isSameSeries(left: string, right: string, threshold: number): boolean {
  return formsSimilarity(withoutSubtitle(left), withoutSubtitle(right)) >= threshold;
}

/**
 * The titles of two records alike as written, or both without their initial article — never one
 * against the other: « Le mur ; L'existentialisme… » would join the one work it collects.
 */
function sameTitle(left: CatalogRecord, right: CatalogRecord, threshold: number): boolean {
  return recordTitles(left).some((leftTitle) =>
    recordTitles(right).some(
      (rightTitle) =>
        // « 17 lunes » and « 18 lunes » are 0.875 alike and two works (research.md §5.6).
        haveSameNumbers(leftTitle, rightTitle) &&
        (similarity(leftTitle, rightTitle) >= threshold ||
          similarity(withoutArticle(leftTitle), withoutArticle(rightTitle)) >= threshold),
    ),
  );
}

/**
 * A main author of one record is an author, in any role, of the other: two editions share their
 * author, and an adaptation names the original's author among its own (« Le Mystère des pavots
 * blancs », research.md §5.7). Two works that share only a translator stay apart.
 */
function sameAuthor(left: CatalogRecord, right: CatalogRecord, threshold: number): boolean {
  if (principalAuthors(left).length === 0 || principalAuthors(right).length === 0) {
    return left.authors.length === right.authors.length;
  }
  return (
    namesOneOf(principalAuthors(left), right.authors, threshold) ||
    namesOneOf(principalAuthors(right), left.authors, threshold)
  );
}

/** Whether two records name the same main authors: all of them, and one at least. */
function haveSameMainAuthors(
  left: CatalogRecord,
  right: CatalogRecord,
  threshold: number,
): boolean {
  const [leftMain, rightMain] = [mainAuthors(left), mainAuthors(right)];
  return (
    leftMain.length > 0 &&
    rightMain.length > 0 &&
    leftMain.every((author) => namesOneOf([author], rightMain, threshold)) &&
    rightMain.every((author) => namesOneOf([author], leftMain, threshold))
  );
}

function namesOneOf(
  authors: readonly RecordAuthor[],
  others: readonly RecordAuthor[],
  threshold: number,
): boolean {
  // The full name, not the surname alone: two Camus are not one author.
  return authors.some((author) =>
    others.some((other) => similarity(fullName(author), fullName(other)) >= threshold),
  );
}

function fullName(author: RecordAuthor): string {
  return nameForms(author.name).at(0) ?? author.name;
}

function principalAuthors(record: CatalogRecord): readonly RecordAuthor[] {
  const main = mainAuthors(record);
  return main.length > 0 ? main : record.authors;
}

/** The main authors a record names, if any. */
export function mainAuthors(record: CatalogRecord): readonly RecordAuthor[] {
  return record.authors.filter((author) => author.role === 'main');
}
