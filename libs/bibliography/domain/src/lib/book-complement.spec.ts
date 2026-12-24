import { describe, expect, it } from 'vitest';

import { bookComplementOf } from './book-complement.js';

const VOLUME = {
  title: 'Les jardins de sel',
  authors: ['Odile Varenne'],
  summary: 'Un résumé inventé.',
  coverUrl: 'https://books.example/cover.jpg',
  link: 'https://books.example/volume',
};

describe('bookComplementOf', () => {
  it('keeps the summary, the cover and the link, and nothing else of the volume', () => {
    expect(bookComplementOf(VOLUME)).toStrictEqual({
      summary: 'Un résumé inventé.',
      coverUrl: 'https://books.example/cover.jpg',
      link: 'https://books.example/volume',
    });
  });

  // FR-013: the block carries a summary, or is not there.
  it.each([
    ['no summary', { title: 'X', authors: [], link: VOLUME.link }],
    ['a blank summary', { ...VOLUME, summary: '  \n' }],
    ['no link, which its terms require', { title: 'X', authors: [], summary: VOLUME.summary }],
    ['a link that is not https', { ...VOLUME, link: 'http://books.example/volume' }],
  ])('is nothing with %s', (_case, volume) => {
    expect(bookComplementOf(volume)).toBeUndefined();
  });

  it('goes without a cover that is not https', () => {
    expect(bookComplementOf({ ...VOLUME, coverUrl: 'http://books.example/c.jpg' })).toStrictEqual({
      summary: 'Un résumé inventé.',
      link: 'https://books.example/volume',
    });
  });
});
