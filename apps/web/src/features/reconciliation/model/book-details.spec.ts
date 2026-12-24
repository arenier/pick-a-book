import { describe, expect, it } from 'vitest';

import { BARE_DETAILS, FULL_DETAILS } from '../testing/book-details';
import { isWireBookDetails, toBookDetails } from './book-details';

describe('isWireBookDetails', () => {
  it.each([
    ['every field', FULL_DETAILS],
    ['only what is always there', BARE_DETAILS],
    ['a summary with no source', { ...BARE_DETAILS, summary: { text: 'Un résumé.' } }],
    ['a collection with no number', { ...BARE_DETAILS, edition: { collection: { name: 'X' } } }],
  ])('accepts %s', (_case, body) => {
    expect(isWireBookDetails(body)).toBe(true);
  });

  // All or nothing (`web-ports.md`): one field off the contract refuses the whole.
  it.each([
    ['nothing', null],
    ['no word on completeness', { ...FULL_DETAILS, isComplete: undefined }],
    ['a link that is not https', { ...FULL_DETAILS, recordUrl: 'javascript:alert(1)' }],
    ['a genre no label exists for', { ...FULL_DETAILS, genre: '823' }],
    ['a language that is not a code', { ...FULL_DETAILS, language: 'français' }],
    ['an original title that is not a text', { ...FULL_DETAILS, originalTitle: 12 }],
    ['a day that does not exist', { ...FULL_DETAILS, updatedOn: '2021-13-40' }],
    ['a summary with no text', { ...FULL_DETAILS, summary: { source: 'Electre' } }],
    ['no edition', { ...FULL_DETAILS, edition: undefined }],
    ['a year that is not a number', { ...FULL_DETAILS, edition: { year: '2010' } }],
    ['a collection with no name', { ...FULL_DETAILS, edition: { collection: { number: '1' } } }],
    [
      'a currency it does not know',
      { ...FULL_DETAILS, edition: { price: { amount: 3, currency: 'USD' } } },
    ],
  ])('refuses %s', (_case, body) => {
    expect(isWireBookDetails(body)).toBe(false);
  });
});

describe('toBookDetails', () => {
  it('keeps every field of the contract', () => {
    expect(toBookDetails(FULL_DETAILS)).toStrictEqual(FULL_DETAILS);
  });

  it('gives no key to what the record does not say', () => {
    expect(toBookDetails(BARE_DETAILS)).toStrictEqual(BARE_DETAILS);
  });

  it('leaves out what the contract does not name', () => {
    const edition = { publisher: 'Nathan', cover: 'https://example.org' };
    const more = { ...BARE_DETAILS, score: 0.93, edition };

    expect(toBookDetails(more)).toStrictEqual({
      ...BARE_DETAILS,
      edition: { publisher: 'Nathan' },
    });
  });
});
