import { CatalogRecord } from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { recorded } from '../testing/bnf-recordings.js';
import { BnfBookDetailsReaderAdapter } from './bnf-book-details-reader.adapter.js';
import { readSearchResponse } from './sru-response.js';

const reader = new BnfBookDetailsReaderAdapter();

/** A UNIMARC record as it is kept, of the zones a scenario names. */
const aRecord = (...zones: readonly [tag: string, ...subfields: [string, string][]][]) =>
  unwrap(
    CatalogRecord.of({
      id: 'ark:/12148/cbtest',
      title: 'Un titre inventé',
      authors: [],
      context: {},
      format: 'unimarc',
      raw: `<mxc:record xmlns:mxc="info:lc/xmlns/marcxchange-v2" id="ark:/12148/cbtest">${zones
        .map(
          ([tag, ...subfields]) =>
            `<mxc:datafield tag="${tag}">${subfields
              .map(([code, text]) => `<mxc:subfield code="${code}">${text}</mxc:subfield>`)
              .join('')}</mxc:datafield>`,
        )
        .join('')}</mxc:record>`,
    }),
  );

/** The details with their value objects as plain values. */
const plain = (record: CatalogRecord) => {
  const { edition, recordUrl: _address, ...work } = reader.read(record);
  const { isbn, price, ...rest } = edition;
  return {
    ...work,
    edition: {
      ...rest,
      ...(isbn === undefined ? {} : { isbn: isbn.value }),
      ...(price === undefined ? {} : { price: `${price.amount} ${price.currency}` }),
    },
  };
};

describe('BnfBookDetailsReaderAdapter, on a recorded record', () => {
  it('reads the work, then the edition', async () => {
    const [record] = unwrap(
      readSearchResponse(await recorded('record-by-ark'), { format: 'full', maxRecords: 1 }),
    );

    const { summary, ...details } = plain(unwrap(CatalogRecord.of(fieldsOf(record))));

    expect(details).toStrictEqual({
      genre: '809',
      language: 'fr',
      updatedOn: '2021-10-11',
      edition: {
        publisher: 'Nathan',
        year: 2021,
        pages: 115,
        format: '21 cm',
        isbn: '9782092493588',
        price: '9.95 EUR',
      },
    });
    expect(summary?.source).toBe('éditeur');
    expect(summary?.text).toMatch(/^La version collector et familiale/u);
  });
});

/** The record again from its fields: a page may be empty, and a spec holds no condition. */
function fieldsOf(record: CatalogRecord | undefined) {
  if (record === undefined) {
    throw new Error('the recording holds no record');
  }
  return {
    id: record.id.value,
    title: record.title,
    authors: [],
    context: record.context,
    raw: record.raw,
    format: record.format,
  };
}

describe('BnfBookDetailsReaderAdapter, on what a record may hold', () => {
  it('gives the public address of the record', () => {
    expect(reader.read(aRecord()).recordUrl).toBe('https://catalogue.bnf.fr/ark:/12148/cbtest');
  });

  it('reads a translation: its language, the original one and the original title', () => {
    const record = aRecord(
      ['101', ['a', 'fre'], ['c', 'eng']],
      ['454', ['t', 'An Invented Title']],
    );

    expect(plain(record)).toStrictEqual({
      language: 'fr',
      originalLanguage: 'en',
      originalTitle: 'An Invented Title',
      edition: {},
    });
  });

  it('reads a collection with its number', () => {
    const record = aRecord(['225', ['a', 'Folio'], ['v', '822']]);

    expect(plain(record).edition).toStrictEqual({ collection: { name: 'Folio', number: '822' } });
  });
});

describe('BnfBookDetailsReaderAdapter, on zones that repeat', () => {
  // A record names a series, then the publisher's collection: each has its own number.
  it('never gives a collection the number of another', () => {
    const record = aRecord(['225', ['a', 'Folio junior']], ['225', ['a', 'Série X'], ['v', '3']]);

    expect(plain(record).edition).toStrictEqual({ collection: { name: 'Folio junior' } });
  });

  it('never credits a summary to the source of another', () => {
    const record = aRecord(
      ['330', ['a', 'Un premier résumé']],
      ['330', ['a', 'Un second résumé'], ['2', 'Electre']],
    );

    expect(plain(record)).toStrictEqual({ summary: { text: 'Un premier résumé' }, edition: {} });
  });

  it('reads the year the catalogue writes apart from the publisher', () => {
    const record = aRecord(['214', ['c', 'Taschen France']], ['214', ['d', 'C 2019']]);

    expect(plain(record).edition).toStrictEqual({ publisher: 'Taschen France', year: 2019 });
  });

  it('reads the older zone of the publisher, and the newer one', () => {
    const older = aRecord(['210', ['c', 'Gallimard'], ['d', '1972']]);
    const newer = aRecord(['214', ['c', 'Nathan'], ['d', 'DL 2021']]);

    expect([plain(older).edition, plain(newer).edition]).toStrictEqual([
      { publisher: 'Gallimard', year: 1972 },
      { publisher: 'Nathan', year: 2021 },
    ]);
  });
});

describe('BnfBookDetailsReaderAdapter, on what a record leaves unsure', () => {
  it('leaves the ISBN out when the record has several', () => {
    const record = aRecord(
      ['010', ['a', '978-2-09-249358-8']],
      ['010', ['a', '978-2-07-036002-4']],
    );

    expect(plain(record).edition).toStrictEqual({});
  });

  it('reads one ISBN written with ten digits and with thirteen', () => {
    const record = aRecord(['010', ['a', '2-07-036002-4']], ['010', ['a', '978-2-07-036002-4']]);

    expect(plain(record).edition).toStrictEqual({ isbn: '2070360024' });
  });

  // An omnibus: the title and the language of its first work are not those of the book.
  it('leaves the original title and language out when the record has several', () => {
    const record = aRecord(
      ['101', ['a', 'fre'], ['c', 'eng'], ['c', 'ger']],
      ['454', ['t', 'A First Title']],
      ['454', ['t', 'A Second Title']],
    );

    expect(plain(record)).toStrictEqual({ language: 'fr', edition: {} });
  });

  it('leaves the price out when two zones disagree', () => {
    const record = aRecord(['010', ['d', '12 EUR']], ['010', ['d', '20 EUR']]);

    expect(plain(record).edition).toStrictEqual({});
  });

  it('reads nothing from a record it cannot parse', () => {
    const record = unwrap(
      CatalogRecord.of({
        id: 'ark:/12148/cbtest',
        title: 'Un titre inventé',
        authors: [],
        context: {},
        format: 'unimarc',
        raw: '<not a record',
      }),
    );

    expect(plain(record)).toStrictEqual({ edition: {} });
  });
});

// The author-only step keeps a light record: its publisher and collection, and nothing else.
describe('BnfBookDetailsReaderAdapter, on a light record', () => {
  it('reads what the reconciliation already read', () => {
    const record = unwrap(
      CatalogRecord.of({
        id: 'ark:/12148/cbtest',
        title: 'Un titre inventé',
        authors: [],
        context: { publisher: 'Gallimard', collection: 'Folio' },
        format: 'dublin-core',
        raw: '<oai_dc:dc/>',
      }),
    );

    expect(plain(record)).toStrictEqual({
      edition: { publisher: 'Gallimard', collection: { name: 'Folio' } },
    });
  });
});
