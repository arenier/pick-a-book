import { describe, expect, it } from 'vitest';

import { readsAsReference } from './read-as-reference';

const LA_PESTE = { recordId: 'ark:/12148/cb1', title: 'La peste', authors: ['Camus, Albert'] };
const LA_VIE_DEVANT_SOI = {
  recordId: 'ark:/12148/cb2',
  title: 'La vie devant soi',
  authors: ['Gary, Romain'],
};
const ASTERIX = {
  recordId: 'ark:/12148/cb3',
  title: 'Astérix le Gaulois',
  authors: ['Goscinny, René', 'Uderzo, Albert'],
};

// FR-009: what was read is shown when it differs from the reference form, and only then — the
// catalogue writes « Camus, Albert » where nearly every spine says « Albert Camus ».
describe('readsAsReference, of a spine that names the same author otherwise', () => {
  it.each([
    ['in the order of a spine', 'Albert Camus'],
    ['in the order of the catalogue', 'Camus, Albert'],
    ['in capitals', 'ALBERT CAMUS'],
    ['by the surname alone', 'CAMUS'],
    ['by an initial', 'A. Camus'],
  ])('holds for a name written %s', (_label, author) => {
    expect(readsAsReference({ title: 'La Peste', author }, LA_PESTE)).toBe(true);
  });

  it('holds for accents left out', () => {
    const read = { title: 'ASTERIX LE GAULOIS', author: 'RENE GOSCINNY' };

    expect(readsAsReference(read, ASTERIX)).toBe(true);
  });

  it.each(['Goscinny & Uderzo', 'R. Goscinny - A. Uderzo', 'René Goscinny, Albert Uderzo'])(
    'holds for several names, each an author of the record: %s',
    (author) => {
      expect(readsAsReference({ title: 'Astérix le Gaulois', author }, ASTERIX)).toBe(true);
    },
  );

  it('holds for a name the catalogue writes in one piece, or with its dates', () => {
    const tintin = { recordId: 'ark:/12148/cb4', title: 'Tintin', authors: ['Hergé (1907-1983)'] };

    expect(readsAsReference({ title: 'Tintin', author: 'HERGÉ' }, tintin)).toBe(true);
  });

  it('holds when no author was read: the title is all there is to compare', () => {
    expect(readsAsReference({ title: 'La Peste' }, LA_PESTE)).toBe(true);
  });
});

describe('readsAsReference, of a spine that says something else', () => {
  it.each([
    ['a pen name', { title: 'La Vie devant soi', author: 'Émile Ajar' }, LA_VIE_DEVANT_SOI],
    ['a misread name', { title: 'La Peste', author: 'Albert Canus' }, LA_PESTE],
    ['another first name', { title: 'La Peste', author: 'Marcel Camus' }, LA_PESTE],
    ['a first name alone', { title: 'La Peste', author: 'Albert' }, LA_PESTE],
    [
      'one name the record lacks',
      { title: 'Astérix le Gaulois', author: 'Goscinny & Tabary' },
      ASTERIX,
    ],
    ['a mark that names nobody', { title: 'La Peste', author: '&' }, LA_PESTE],
    ['another title', { title: 'La Pest', author: 'Albert Camus' }, LA_PESTE],
    [
      'an author where the record names none',
      { title: 'La Peste', author: 'Albert Camus' },
      { ...LA_PESTE, authors: [] },
    ],
  ])('does not hold for %s', (_label, read, reference) => {
    expect(readsAsReference(read, reference)).toBe(false);
  });
});
