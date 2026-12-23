import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { ReadBook } from './read-book.js';

/** The decomposition of a read title, in the terms the matching rule uses. */
function decompose(title: string, author?: string) {
  const read = ReadBook.of(title, author);
  if (!read.ok) {
    return read.error.kind;
  }
  return {
    segments: read.value.segments,
    volume: read.value.volume,
    names: read.value.names,
  };
}

describe('ReadBook', () => {
  it('keeps what was read, spaces normalised', () => {
    const read = ReadBook.of('  La   Peste ', ' Albert  Camus ');

    expect({ title: unwrap(read).title, author: unwrap(read).author }).toStrictEqual({
      title: 'La Peste',
      author: 'Albert Camus',
    });
  });

  it('reads a book with no author as having none', () => {
    const read = ReadBook.of('La Peste');

    expect({ author: unwrap(read).author, names: unwrap(read).names }).toStrictEqual({
      author: undefined,
      names: [],
    });
  });
});

describe('ReadBook, the title decomposed', () => {
  describe('decomposes the title', () => {
    it.each([
      ['a plain title, as one segment', 'La Peste', ['La Peste'], undefined],
      ['a mention in parentheses, removed', 'La Peste (Folio)', ['La Peste'], undefined],
      [
        'an edition code in parentheses, removed',
        'Le Petit Prince (J2690)',
        ['Le Petit Prince'],
        undefined,
      ],
      [
        'segments on a spaced dash',
        'Percy Jackson - La Mer des Monstres',
        ['Percy Jackson', 'La Mer des Monstres'],
        undefined,
      ],
      [
        'segments on an en dash',
        'Percy Jackson – La Mer des Monstres',
        ['Percy Jackson', 'La Mer des Monstres'],
        undefined,
      ],
      ['segments on an em dash', 'Dune — Le Messie', ['Dune', 'Le Messie'], undefined],
      ['segments on a colon', 'Dune : Le Messie', ['Dune', 'Le Messie'], undefined],
      [
        'segments on a slash',
        'Astérix / Le Tour de Gaule',
        ['Astérix', 'Le Tour de Gaule'],
        undefined,
      ],
      ['a hyphen inside a word, kept', 'Au-delà du réel', ['Au-delà du réel'], undefined],
      ['a volume in parentheses, extracted and kept', 'Éternels (tome 3)', ['Éternels'], 3],
      ['a volume written T2', 'Harry Potter T2', ['Harry Potter'], 2],
      ['a volume written as an ordinal', 'Les Rois maudits 2e', ['Les Rois maudits'], 2],
      ['a volume in Roman numerals', 'Les Rois maudits tome IV', ['Les Rois maudits'], 4],
      ['a volume of one Roman letter', 'Dune - T. V', ['Dune'], 5],
      ['a word that starts like a volume, kept', 'Ti Jean', ['Ti Jean'], undefined],
      ['a Roman numeral with no volume word, kept', 'Louis XVI', ['Louis XVI'], undefined],
      ['letters that write no numeral, kept', 'Tome IVX', ['Tome IVX'], undefined],
      ['a volume of its own segment', 'Tome 4 - Le Sang des elfes', ['Le Sang des elfes'], 4],
      ['a lone number beside a title', 'Percy Jackson - 2', ['Percy Jackson'], 2],
      ['a title that is only a number, kept as the title', '1984', ['1984'], undefined],
      ['a number inside a title, kept', '17 lunes', ['17 lunes'], undefined],
    ])('%s', (_case, title, segments, volume) => {
      expect(decompose(title)).toStrictEqual({ segments, volume, names: [] });
    });
  });
});

describe('ReadBook, a volume mention that may belong to the title', () => {
  const asTitle = (title: string) => unwrap(ReadBook.of(title)).numberKept;

  it.each([
    [
      "2001 : l'odyssée de l'espace",
      { segments: ['2001', "l'odyssée de l'espace"], volume: undefined },
    ],
    ['Vol 714 pour Sydney', { segments: ['Vol 714 pour Sydney'], volume: undefined }],
    ['1984 - Folio', { segments: ['1984', 'Folio'], volume: undefined }],
    [
      "2001 : l'odyssée de l'espace (tome 3)",
      { segments: ['2001', "l'odyssée de l'espace"], volume: 3 },
    ],
  ])('keeps the number of « %s » in a second reading', (title, reading) => {
    expect(asTitle(title)).toStrictEqual(reading);
  });

  it.each(['La Peste', '1984', '17 lunes', 'Éternels (tome 3)'])(
    'has no second reading for « %s »',
    (title) => {
      expect(asTitle(title)).toBeUndefined();
    },
  );
});

describe('ReadBook, the author decomposed', () => {
  describe('decomposes the author', () => {
    it.each([
      ['one name', 'Albert Camus', ['Albert Camus']],
      ['two names on a spaced dash', 'D. Pennac - J. Ferrandez', ['D. Pennac', 'J. Ferrandez']],
      ['two names on an en dash', 'D. Pennac – J. Ferrandez', ['D. Pennac', 'J. Ferrandez']],
      ['two names on an em dash', 'D. Pennac — J. Ferrandez', ['D. Pennac', 'J. Ferrandez']],
      ['a hyphenated first name, kept whole', 'Jean-Paul Sartre', ['Jean-Paul Sartre']],
      ['two names on a slash', 'Goscinny/Uderzo', ['Goscinny', 'Uderzo']],
      ['two names on « et »', 'Goscinny et Uderzo', ['Goscinny', 'Uderzo']],
      ['two names on an ampersand', 'Goscinny & Uderzo', ['Goscinny', 'Uderzo']],
      ['names on commas', 'Uderzo, Goscinny, Morris', ['Uderzo', 'Goscinny', 'Morris']],
    ])('%s', (_case, author, names) => {
      expect(decompose('Astérix', author)).toStrictEqual({
        segments: ['Astérix'],
        volume: undefined,
        names,
      });
    });
  });
});

describe('ReadBook, what it refuses', () => {
  it.each([
    ['an empty title', '', undefined],
    ['a blank title', '   ', undefined],
    ['a title over 500 characters', 'a'.repeat(501), undefined],
    ['an empty author, never read as no author', 'La Peste', ''],
    ['a blank author, never read as no author', 'La Peste', '   '],
  ])('refuses %s', (_case, title, author) => {
    expect(decompose(title, author)).toBe('invalid-value');
  });
});
