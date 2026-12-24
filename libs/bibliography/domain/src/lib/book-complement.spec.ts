import { describe, expect, it } from 'vitest';

import { bookComplementOf } from './book-complement.js';

const SUMMARY =
  'Un résumé inventé, assez long pour dire de quoi parle le livre : une île, ses marées et ceux qui les comptent.';

const VOLUME = {
  title: 'Les jardins de sel',
  authors: ['Odile Varenne'],
  summary: SUMMARY,
  coverUrl: 'https://books.example/cover.jpg',
  link: 'https://books.example/volume',
  language: 'fr',
};

describe('bookComplementOf', () => {
  it('keeps the summary, its language, the cover and the link, and nothing else of the volume', () => {
    expect(bookComplementOf(VOLUME)).toStrictEqual({
      summary: SUMMARY,
      coverUrl: 'https://books.example/cover.jpg',
      link: 'https://books.example/volume',
      language: 'fr',
    });
  });

  // FR-013: the block carries a summary, or is not there.
  it.each([
    ['no summary', { title: 'X', authors: [], link: VOLUME.link }],
    ['a blank summary', { ...VOLUME, summary: '  \n' }],
    // Seen: a label for a summary, which tells nothing of the book.
    ['a summary under 80 characters', { ...VOLUME, summary: 'a'.repeat(79) }],
    ['a short one padded with spaces', { ...VOLUME, summary: `a${' '.repeat(100)}` }],
    ['no link, which its terms require', { title: 'X', authors: [], summary: VOLUME.summary }],
    ['a link that is not https', { ...VOLUME, link: 'http://books.example/volume' }],
  ])('is nothing with %s', (_case, volume) => {
    expect(bookComplementOf(volume)).toBeUndefined();
  });

  it('takes a summary of 80 characters', () => {
    const summary = 'a'.repeat(80);

    expect(bookComplementOf({ ...VOLUME, summary })?.summary).toBe(summary);
  });

  it('goes without a cover that is not https', () => {
    expect(bookComplementOf({ ...VOLUME, coverUrl: 'http://books.example/c.jpg' })).toStrictEqual({
      summary: SUMMARY,
      link: 'https://books.example/volume',
      language: 'fr',
    });
  });

  // A browser ignores what is not a language tag, and a screen reader then guesses.
  it('goes without a language that is not a tag', () => {
    expect(bookComplementOf({ ...VOLUME, language: 'français' })).not.toHaveProperty('language');
  });
});
