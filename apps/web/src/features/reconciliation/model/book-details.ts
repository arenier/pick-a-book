import { isGenre, type Genre } from './genre';

/**
 * A local copy of the contract's card (specs/004-bibliographic-enrichment,
 * contracts/book-card-api.md §1), on purpose: a slice owns the shape it reads (`fix-twins.md`).
 * What the record does not say has no key.
 */

/** What holds for the reference edition only, which may not be the one on the shelf (FR-004). */
export interface EditionDetails {
  readonly publisher?: string;
  readonly year?: number;
  readonly pages?: number;
  readonly format?: string;
  readonly collection?: { readonly name: string; readonly number?: string };
  readonly price?: { readonly amount: number; readonly currency: 'EUR' | 'FRF' };
  readonly isbn?: string;
}

export interface BookDetails {
  /** False when the catalogue did not give the full record: the rest will be asked again. */
  readonly isComplete: boolean;
  readonly recordUrl: string;
  /** The day the record was last updated, `YYYY-MM-DD`. */
  readonly updatedOn?: string;
  readonly genre?: Genre;
  /** Short codes: `fr`, `en`. */
  readonly language?: string;
  readonly originalLanguage?: string;
  readonly originalTitle?: string;
  readonly summary?: { readonly text: string; readonly source?: string };
  readonly edition: EditionDetails;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isText = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => typeof value === 'number';
const isMissingOr = (guard: (value: unknown) => boolean, value: unknown): boolean =>
  value === undefined || guard(value);

/** `Intl.DisplayNames` throws on what is not a code. */
const isLanguage = (value: unknown): boolean => isText(value) && /^[a-z]{2,3}$/u.test(value);

const isDay = (value: unknown): boolean =>
  isText(value) && /^\d{4}-\d{2}-\d{2}$/u.test(value) && !Number.isNaN(Date.parse(value));

const isSummary = (value: unknown): boolean =>
  isRecord(value) && isText(value['text']) && isMissingOr(isText, value['source']);

const isCollection = (value: unknown): boolean =>
  isRecord(value) && isText(value['name']) && isMissingOr(isText, value['number']);

const isPrice = (value: unknown): boolean =>
  isRecord(value) &&
  isNumber(value['amount']) &&
  (value['currency'] === 'EUR' || value['currency'] === 'FRF');

const isEdition = (value: unknown): boolean =>
  isRecord(value) &&
  isMissingOr(isText, value['publisher']) &&
  isMissingOr(isNumber, value['year']) &&
  isMissingOr(isNumber, value['pages']) &&
  isMissingOr(isText, value['format']) &&
  isMissingOr(isCollection, value['collection']) &&
  isMissingOr(isPrice, value['price']) &&
  isMissingOr(isText, value['isbn']);

/** Whether a parsed JSON value is the card of the contract: whole, or not at all. */
export function isWireBookDetails(value: unknown): value is BookDetails {
  return (
    isRecord(value) &&
    typeof value['isComplete'] === 'boolean' &&
    isText(value['recordUrl']) &&
    value['recordUrl'].startsWith('https://') &&
    isMissingOr(isDay, value['updatedOn']) &&
    isMissingOr(isGenre, value['genre']) &&
    isMissingOr(isLanguage, value['language']) &&
    isMissingOr(isLanguage, value['originalLanguage']) &&
    isMissingOr(isText, value['originalTitle']) &&
    isMissingOr(isSummary, value['summary']) &&
    isEdition(value['edition'])
  );
}

/** A card of the contract, rebuilt field by field: what the guard did not look at stays out. */
export function toBookDetails(details: BookDetails): BookDetails {
  const { updatedOn, genre, language, originalLanguage, originalTitle, summary } = details;

  return {
    isComplete: details.isComplete,
    recordUrl: details.recordUrl,
    ...(updatedOn === undefined ? {} : { updatedOn }),
    ...(genre === undefined ? {} : { genre }),
    ...(language === undefined ? {} : { language }),
    ...(originalLanguage === undefined ? {} : { originalLanguage }),
    ...(originalTitle === undefined ? {} : { originalTitle }),
    ...(summary === undefined ? {} : { summary: toSummary(summary) }),
    edition: toEdition(details.edition),
  };
}

function toSummary({ text, source }: NonNullable<BookDetails['summary']>) {
  return { text, ...(source === undefined ? {} : { source }) };
}

function toEdition(edition: EditionDetails): EditionDetails {
  const { publisher, year, pages, format, collection, price, isbn } = edition;

  return {
    ...(publisher === undefined ? {} : { publisher }),
    ...(year === undefined ? {} : { year }),
    ...(pages === undefined ? {} : { pages }),
    ...(format === undefined ? {} : { format }),
    ...(collection === undefined ? {} : { collection: toCollection(collection) }),
    ...(price === undefined ? {} : { price: { amount: price.amount, currency: price.currency } }),
    ...(isbn === undefined ? {} : { isbn }),
  };
}

function toCollection({ name, number }: NonNullable<EditionDetails['collection']>) {
  return { name, ...(number === undefined ? {} : { number }) };
}
