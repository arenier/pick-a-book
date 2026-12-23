import { describe, expect, it } from 'vitest';

import { authorScore } from './author-forms.js';
import { aRecord, by } from './testing/a-record.js';

const ALAA_EL_ASWANY = 'ark:/12148/cb14453063j';

describe('authorScore, the forms of a name', () => {
  it.each([
    ['in reading order', 'Albert Camus'],
    ['in catalogue order', 'Camus Albert'],
    ['by surname alone', 'Camus'],
    ['by initial', 'A. Camus'],
  ])('recognises an author named %s', (_way, read) => {
    expect(authorScore(read, aRecord({ title: 'La peste', authors: [by('Camus, Albert')] }))).toBe(
      1,
    );
  });

  it('recognises a compound first name by its initials', () => {
    expect(
      authorScore(
        'J.-P. Sartre',
        aRecord({ title: 'La nausée', authors: [by('Sartre, Jean-Paul')] }),
      ),
    ).toBe(1);
  });

  it('ignores the dates the catalogue writes after a name', () => {
    expect(
      authorScore(
        'Victor Hugo',
        aRecord({ title: 'Les misérables', authors: [by('Hugo, Victor (1802-1885)')] }),
      ),
    ).toBe(1);
  });
});

describe('authorScore, the authors of a record', () => {
  it('recognises an illustrator as well as the main author', () => {
    expect(
      authorScore(
        'J. Ferrandez',
        aRecord({
          title: 'Cabot-Caboche',
          authors: [by('Pennac, Daniel'), by('Ferrandez, Jacques', 'secondary')],
        }),
      ),
    ).toBe(1);
  });

  it('forgives a letter slipped in the reading', () => {
    expect(
      authorScore(
        'Marguerite Durras',
        aRecord({ title: "L'Amant", authors: [by('Duras, Marguerite')] }),
      ),
    ).toBeGreaterThanOrEqual(0.85);
  });

  it('does not take an author for another', () => {
    expect(
      authorScore(
        'Marguerite Duras',
        aRecord({ title: 'La peste', authors: [by('Camus, Albert')] }),
      ),
    ).toBeLessThan(0.85);
  });

  it('finds nothing to match in a record that names no author', () => {
    expect(authorScore('Albert Camus', aRecord({ title: 'La peste' }))).toBe(0);
  });
});

describe('authorScore, with the rejected forms of an authority', () => {
  const yacoubian = aRecord({
    title: "L'immeuble Yacoubian",
    authors: [by('Aswānī, ʿAlāʾ al-', 'main', ALAA_EL_ASWANY)],
  });

  it('misses a transliteration the record does not write', () => {
    expect(authorScore('Alaa El Aswany', yacoubian)).toBeLessThan(0.85);
  });

  it('recognises the author by a rejected form of their authority', () => {
    expect(
      authorScore('Alaa El Aswany', yacoubian, new Map([[ALAA_EL_ASWANY, ['Aswany, Alaa el-']]])),
    ).toBe(1);
  });

  it('reads no rejected form of an authority the record does not cite', () => {
    expect(
      authorScore(
        'Alaa El Aswany',
        yacoubian,
        new Map([['ark:/12148/cb00000000x', ['Aswany, Alaa el-']]]),
      ),
    ).toBeLessThan(0.85);
  });
});
