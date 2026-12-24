import { isGenre, type Genre } from './genre.js';
import type { Isbn } from './isbn.js';
import type { Price } from './price.js';

/**
 * What holds for the edition the record describes, and not for the book on the shelf, which may be
 * another one (specs/004-bibliographic-enrichment, FR-004). Kept apart so that no screen mixes it
 * with what holds for the work.
 */
export interface EditionDetails {
  readonly publisher?: string;
  readonly year?: number;
  readonly pages?: number;
  /** As the catalogue writes it: « 21 cm ». */
  readonly format?: string;
  readonly collection?: { readonly name: string; readonly number?: string };
  /** What it cost new when it came out. */
  readonly price?: Price;
  readonly isbn?: Isbn;
}

/** What a catalogue record says of a book, beyond what reconciled it. */
export interface BookDetails {
  /** Where the catalogue shows the record to the public. */
  readonly recordUrl: string;
  readonly genre?: Genre;
  /** BCP 47: « fr ». */
  readonly language?: string;
  /** Set for a translation. */
  readonly originalLanguage?: string;
  readonly originalTitle?: string;
  /** Word for word, with who wrote it when the record says so. */
  readonly summary?: { readonly text: string; readonly source?: string };
  /** The day the catalogue last changed the record, which its licence asks to cite: `YYYY-MM-DD`. */
  readonly updatedOn?: string;
  readonly edition: EditionDetails;
}

/** The same fields as a record gives them, before they are judged. */
export type BookDetailsFields = Omit<BookDetails, 'genre'> & { readonly genre?: string };

const FIRST_YEAR = 1400;
const LAST_YEAR = 2100;

/**
 * The details worth showing. A value that cannot be right is left out rather than refused: a
 * record is written by people over decades, and one bad field says nothing against the others.
 */
export function bookDetailsOf(fields: BookDetailsFields): BookDetails {
  const { recordUrl, genre, language, originalLanguage, originalTitle, summary, updatedOn } =
    fields;
  return {
    recordUrl,
    ...(isGenre(genre) ? { genre } : {}),
    ...(isSaid(language) ? { language } : {}),
    ...(isSaid(originalLanguage) ? { originalLanguage } : {}),
    ...(isSaid(originalTitle) ? { originalTitle } : {}),
    ...(isSaid(summary?.text) ? { summary } : {}),
    ...(isDay(updatedOn) ? { updatedOn } : {}),
    edition: editionOf(fields.edition),
  };
}

function editionOf(fields: EditionDetails): EditionDetails {
  const { publisher, year, pages, format, collection, price, isbn } = fields;
  return {
    ...(isSaid(publisher) ? { publisher } : {}),
    ...(isWholeWithin(year, FIRST_YEAR, LAST_YEAR) ? { year } : {}),
    ...(isWholeWithin(pages, 1, Number.MAX_SAFE_INTEGER) ? { pages } : {}),
    ...(isSaid(format) ? { format } : {}),
    ...(isSaid(collection?.name) ? { collection } : {}),
    ...(price === undefined ? {} : { price }),
    ...(isbn === undefined ? {} : { isbn }),
  };
}

function isSaid(text: string | undefined): text is string {
  return text !== undefined && text.trim().length > 0;
}

function isWholeWithin(value: number | undefined, least: number, most: number): value is number {
  return value !== undefined && Number.isInteger(value) && value >= least && value <= most;
}

/** A day of the calendar, written `YYYY-MM-DD`: `Date` turns the 31st of April into May. */
function isDay(text: string | undefined): text is string {
  if (text === undefined || !/^\d{4}-\d{2}-\d{2}$/u.test(text)) {
    return false;
  }
  const day = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(text);
}
