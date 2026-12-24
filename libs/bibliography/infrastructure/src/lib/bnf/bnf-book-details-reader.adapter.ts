import {
  bookDetailsOf,
  Isbn,
  type BookDetails,
  type BookDetailsFields,
  type BookDetailsReaderPort,
  type CatalogRecord,
  type EditionDetails,
  type Price,
} from '@pick-a-book/bibliography-domain';

import { formatIn, pagesIn, priceIn, yearIn } from './edition-values.js';
import { languageOf } from './language-codes.js';
import { firstZoneWith, readKeptRecord, valuesIn, type MarcRecord } from './marc-record.js';

/**
 * Reads the details of a book in the UNIMARC record the reconciliation kept (specs/004,
 * research.md §1 for the zones). A light record holds none of them: its publisher and collection
 * come from what the reconciliation read.
 */
export class BnfBookDetailsReaderAdapter implements BookDetailsReaderPort {
  read(record: CatalogRecord): BookDetails {
    const kept = record.format === 'unimarc' ? readKeptRecord(record.raw) : undefined;
    return bookDetailsOf({
      recordUrl: `https://catalogue.bnf.fr/${record.id.value}`,
      ...(kept === undefined ? knownOf(record) : fieldsOf(kept)),
    });
  }
}

type FieldsRead = Omit<BookDetailsFields, 'recordUrl'>;

function knownOf({ context }: CatalogRecord): FieldsRead {
  return {
    edition: defined({
      publisher: context.publisher,
      collection: context.collection === undefined ? undefined : { name: context.collection },
    }),
  };
}

function fieldsOf(record: MarcRecord): FieldsRead {
  const first = (tag: string, code: string) => valuesIn(record, tag, code).at(0);
  return {
    ...defined({
      genre: first('686', 'a'),
      language: languageOf(first('101', 'a') ?? ''),
      originalLanguage: languageOf(agreed(record, '101', 'c') ?? ''),
      originalTitle: agreed(record, '454', 't'),
      summary: summaryOf(record),
      updatedOn: first('801', 'c')?.replace(/^(\d{4})(\d{2})(\d{2})$/u, '$1-$2-$3'),
    }),
    edition: editionOf(record, first),
  };
}

function editionOf(
  record: MarcRecord,
  first: (tag: string, code: string) => string | undefined,
): EditionDetails {
  return defined({
    publisher: first('210', 'c') ?? first('214', 'c'),
    year: yearIn(first('210', 'd') ?? first('214', 'd') ?? ''),
    pages: pagesIn(first('215', 'a') ?? ''),
    format: formatIn(first('215', 'd') ?? ''),
    collection: collectionOf(record),
    price: priceOf(record),
    isbn: isbnOf(record),
  });
}

/** The first summary, with the source its own zone gives. */
function summaryOf(record: MarcRecord): FieldsRead['summary'] {
  const zone = firstZoneWith(record, '330', 'a');
  const text = valuesIn(zone, '330', 'a').at(0);
  return text === undefined
    ? undefined
    : { text, ...defined({ source: valuesIn(zone, '330', '2').at(0) }) };
}

/** The first collection, with its own number: a series may come before the publisher's one. */
function collectionOf(record: MarcRecord): EditionDetails['collection'] {
  const zone = firstZoneWith(record, '225', 'a');
  const name = valuesIn(zone, '225', 'a').at(0);
  return name === undefined
    ? undefined
    : { name, ...defined({ number: valuesIn(zone, '225', 'v').at(0) }) };
}

/** The value every zone agrees on: an omnibus has the original title of each of its works. */
function agreed(record: MarcRecord, tag: string, code: string): string | undefined {
  const values = new Set(valuesIn(record, tag, code));
  return values.size === 1 ? [...values].at(0) : undefined;
}

/** The price every zone agrees on: a record with two bindings has two prices. */
function priceOf(record: MarcRecord): Price | undefined {
  return priceIn([...new Set(valuesIn(record, '010', 'd'))].join(' ; '));
}

/** The ISBN of the record, when it has only one, else its bar code. */
function isbnOf(record: MarcRecord): Isbn | undefined {
  const printed = valuesIn(record, '010', 'a');
  const numbers = (printed.length > 0 ? printed : valuesIn(record, '073', 'a')).flatMap((raw) => {
    const isbn = Isbn.of(raw);
    return isbn.ok ? [isbn.value] : [];
  });
  const isbn = numbers.at(0);
  return isbn !== undefined && numbers.every((other) => other.equals(isbn)) ? isbn : undefined;
}

type Defined<T> = { [Key in keyof T]?: Exclude<T[Key], undefined> };

/** The fields that have a value, without the keys of the others. */
function defined<T extends object>(fields: T): Defined<T> {
  const kept: Defined<T> = {};
  for (const key in fields) {
    const value = fields[key];
    if (isDefined(value)) {
      kept[key] = value;
    }
  }
  return kept;
}

function isDefined<T>(value: T): value is Exclude<T, undefined> {
  return value !== undefined;
}
