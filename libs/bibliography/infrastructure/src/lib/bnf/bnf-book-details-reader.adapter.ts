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
import { readKeptRecord, valuesIn, type MarcRecord } from './marc-record.js';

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
  const text = first('330', 'a');
  return {
    ...defined({
      genre: first('686', 'a'),
      language: languageOf(first('101', 'a') ?? ''),
      originalLanguage: languageOf(first('101', 'c') ?? ''),
      originalTitle: first('454', 't'),
      summary: text === undefined ? undefined : { text, ...defined({ source: first('330', '2') }) },
      updatedOn: first('801', 'c')?.replace(/^(\d{4})(\d{2})(\d{2})$/u, '$1-$2-$3'),
    }),
    edition: editionOf(record, first),
  };
}

function editionOf(
  record: MarcRecord,
  first: (tag: string, code: string) => string | undefined,
): EditionDetails {
  const name = first('225', 'a');
  return defined({
    publisher: first('210', 'c') ?? first('214', 'c'),
    year: yearIn(first('210', 'd') ?? first('214', 'd') ?? ''),
    pages: pagesIn(first('215', 'a') ?? ''),
    format: formatIn(first('215', 'd') ?? ''),
    collection:
      name === undefined ? undefined : { name, ...defined({ number: first('225', 'v') }) },
    price: priceOf(record),
    isbn: isbnOf(record),
  });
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
