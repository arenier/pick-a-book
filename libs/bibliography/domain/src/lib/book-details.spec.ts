import { describe, expect, it } from 'vitest';

import { bookDetailsOf } from './book-details.js';

const recordUrl = 'https://catalogue.test/ark:/1';

describe('bookDetailsOf', () => {
  it('keeps what a record says, the edition apart from the work', () => {
    const details = bookDetailsOf({
      recordUrl,
      genre: '803',
      language: 'fr',
      originalLanguage: 'en',
      originalTitle: 'An Invented Title',
      summary: { text: ' A summary. ', source: 'éditeur' },
      updatedOn: '2021-10-11',
      edition: { publisher: 'Nathan', year: 2021, pages: 115, format: '21 cm' },
    });

    expect(details).toStrictEqual({
      recordUrl,
      genre: '803',
      language: 'fr',
      originalLanguage: 'en',
      originalTitle: 'An Invented Title',
      summary: { text: ' A summary. ', source: 'éditeur' },
      updatedOn: '2021-10-11',
      edition: { publisher: 'Nathan', year: 2021, pages: 115, format: '21 cm' },
    });
  });

  it('leaves out what the record does not say', () => {
    expect(bookDetailsOf({ recordUrl, edition: {} })).toStrictEqual({
      recordUrl,
      edition: {},
    });
  });

  // A doubtful value is worse than none (spec, Edge Cases).
  it.each([
    ['a genre the official table does not label', { genre: '823', edition: {} }],
    ['a blank summary', { summary: { text: '  ' }, edition: {} }],
    ['a blank original title', { originalTitle: ' ', edition: {} }],
    ['a date that is not one', { updatedOn: '2021-13-45', edition: {} }],
    ['a year before printing', { edition: { year: 1399 } }],
    ['a year too far ahead', { edition: { year: 2101 } }],
    ['no page at all', { edition: { pages: 0 } }],
    ['a page and a half', { edition: { pages: 1.5 } }],
    ['a blank publisher', { edition: { publisher: '' } }],
    ['a collection without a name', { edition: { collection: { name: ' ', number: '3' } } }],
  ])('leaves out %s', (_case, read) => {
    expect(bookDetailsOf({ recordUrl, ...read })).toStrictEqual({ recordUrl, edition: {} });
  });
});
