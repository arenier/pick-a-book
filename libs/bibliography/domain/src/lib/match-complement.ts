import { normalizeText } from '@pick-a-book/shared-text-match';

import { nameScore } from './author-forms.js';
import { bookComplementOf, type BookComplement, type ComplementVolume } from './book-complement.js';
import type { CatalogRecord } from './catalog-record.js';
import { matchBook } from './match-book.js';
import type { MatchingSettings } from './matching-settings.js';
import { ReadBook } from './read-book.js';
import { formsSimilarity, titleScore } from './title-forms.js';

/**
 * The complement of a confirmed book among the volumes a source answered, by the rule of the
 * reconciliation (specs/004-bibliographic-enrichment, FR-014). A volume stands for the reading and
 * the BnF record for the catalogue: the source writes its titles as freely as a spine, « Percy
 * Jackson - Tome 2 - La mer des monstres », and only the record says what is a series or a number.
 *
 * Nobody confirms the result, so what the reconciliation would leave to the user is refused here.
 * Each volume is judged alone: one without a summary never lends its place to a near one.
 */
export function matchComplement(
  record: CatalogRecord,
  volumes: readonly ComplementVolume[],
  settings: MatchingSettings,
): BookComplement | undefined {
  return volumes
    .filter((volume) => isSameBook(volume, record, settings))
    .map((volume) => bookComplementOf(volume))
    .find((complement) => complement !== undefined);
}

function isSameBook(
  volume: ComplementVolume,
  record: CatalogRecord,
  settings: MatchingSettings,
): boolean {
  const { title, subtitle, authors } = volume;
  const isConfirmed = (written: string) => isConfirmedBy(written, authors.at(0), record, settings);
  return (
    isWrittenByMainAuthor(authors.at(0), record, settings) &&
    isSameKind(volume, record) &&
    isSameNumber(volume, record, settings) &&
    (subtitle === undefined
      ? isConfirmed(title)
      : isConfirmed(`${title} : ${subtitle}`) ||
        // A subtitle the record does not know (« roman ») is left out only beside its own title:
        // beside its series, it is the title of another volume.
        (holdsTitleOf(record, title, settings) && isConfirmed(title)))
  );
}

function isConfirmedBy(
  title: string,
  author: string | undefined,
  record: CatalogRecord,
  settings: MatchingSettings,
): boolean {
  const read = ReadBook.of(title, author);
  return read.ok && matchBook(read.value, [record], settings).verdict === 'confirmed';
}

function holdsTitleOf(record: CatalogRecord, title: string, settings: MatchingSettings): boolean {
  const read = ReadBook.of(title);
  return (
    read.ok &&
    [title, ...read.value.segments].some(
      (segment) => titleScore(segment, record) >= settings.fields.titleThreshold,
    )
  );
}

/**
 * Whether the first author the volume names is a main one of the record. An adaptation names the
 * author of the original too, but after its own.
 */
function isWrittenByMainAuthor(
  first: string | undefined,
  record: CatalogRecord,
  settings: MatchingSettings,
): boolean {
  return (
    first !== undefined &&
    record.authors.some(
      (author) =>
        author.role === 'main' && nameScore(first, author) >= settings.fields.authorThreshold,
    )
  );
}

/** What a title says when the book is made from the work, and is not it, once normalised. */
const OTHER_KINDS =
  /\b(?:integrale|coffret|roman graphique|graphic novel|bande dessinee|manga|fiche de lecture|analyse|commentaire|resume|extraits|abrege|adaptation)\b/gu;

const YEAR = /\b\d{4}\b/gu;

/** Whether both are the work itself, or the same thing made from it, over the same years. */
function isSameKind(volume: ComplementVolume, record: CatalogRecord): boolean {
  const written = normalizeText(`${volume.title} ${volume.subtitle ?? ''}`);
  const known = normalizeText(`${record.title} ${record.titleComplement ?? ''}`);
  return [OTHER_KINDS, YEAR].every(
    (pattern) => mentionsOf(pattern, written) === mentionsOf(pattern, known),
  );
}

const mentionsOf = (pattern: RegExp, text: string): string =>
  [...new Set(text.match(pattern))].toSorted().join(' ');

/**
 * Whether no number the volume states is another than the record's, and one is stated when only it
 * tells the volumes of a series apart: « Éternels » alone may be any of them.
 */
function isSameNumber(
  volume: ComplementVolume,
  record: CatalogRecord,
  settings: MatchingSettings,
): boolean {
  const { series, volume: number } = record.context;
  const expected = number ?? numberIn(record.title);
  const stated = numbersStated(volume, record);
  const isTitledAsSeries =
    number !== undefined &&
    (series === undefined ||
      formsSimilarity(record.title, series) >= settings.fields.titleThreshold);
  return stated.every((one) => one === expected) && (!isTitledAsSeries || stated.length > 0);
}

/** The volumes a title and a subtitle state. The record's own title states none: « Vol 714 pour Sydney ». */
function numbersStated({ title, subtitle }: ComplementVolume, record: CatalogRecord): number[] {
  const isOwnTitle = normalizeText(title) === normalizeText(record.title);
  return [
    isOwnTitle ? undefined : numberIn(title),
    // Read as a mention beside a title: « Tome 2 » alone would be a title.
    subtitle === undefined ? undefined : numberIn(`_ (${subtitle.replaceAll(/[()]/gu, ' ')})`),
  ].filter((number) => number !== undefined);
}

function numberIn(title: string): number | undefined {
  const read = ReadBook.of(title);
  return read.ok ? read.value.volume : undefined;
}
