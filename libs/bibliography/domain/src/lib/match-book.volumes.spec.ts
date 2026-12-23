import { describe, expect, it } from 'vitest';

import { aRecord, by } from './testing/a-record.js';
import { match, verdictOf } from './testing/matching.js';

const angeNoir = (volume: number) =>
  aRecord({
    id: 'ange-noir',
    title: 'Ange noir',
    context: { series: 'Night World', volume },
  });

describe('matchBook, a volume read with no volume word (FR-019)', () => {
  it('confirms the record that carries the number', () => {
    const first = aRecord({ id: 'eternels-1', title: 'Éternels', context: { volume: 1 } });
    const third = aRecord({ id: 'eternels-3', title: 'Éternels', context: { volume: 3 } });

    expect(verdictOf(match('Éternels 3', undefined, [first, third]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['eternels-3'],
    });
  });

  it('finds nothing in another volume of the series', () => {
    const first = aRecord({ id: 'eternels-1', title: 'Éternels', context: { volume: 1 } });

    expect(verdictOf(match('Éternels 3', undefined, [first]))).toStrictEqual({
      verdict: 'not_found',
      retained: [],
    });
  });

  it('confirms a title that ends with a number of its own', () => {
    const charly = aRecord({ id: 'charly', title: 'Charly 9', authors: [by('Teulé, Jean')] });

    expect(verdictOf(match('Charly 9', 'Jean Teulé', [charly]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['charly'],
    });
  });
});

describe('matchBook, a volume read with no volume word, beside its title (FR-019)', () => {
  it('confirms the volume read by its title and its number', () => {
    expect(verdictOf(match('Night World 4 - Ange Noir', undefined, [angeNoir(4)]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['ange-noir'],
    });
  });

  // The number is only a guess: against a title found, it leaves a doubt, never an absence.
  it('leaves the title found to the user when the record numbers it otherwise', () => {
    expect(verdictOf(match('Night World 4 - Ange Noir', undefined, [angeNoir(5)]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['ange-noir'],
      partial: true,
    });
  });
});

describe('matchBook, the number of a collection in parentheses (FR-003)', () => {
  it('confirms the volume it says nothing of', () => {
    const volume = aRecord({
      id: 'mer-des-monstres',
      title: 'La mer des monstres',
      context: { series: 'Percy Jackson', volume: 2 },
    });

    expect(verdictOf(match('La Mer des Monstres (1495)', undefined, [volume]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['mer-des-monstres'],
    });
  });
});

describe('matchBook, a number that opens the title beside a segment unexplained (FR-004)', () => {
  it('is ambiguous on the title found, never without a record', () => {
    const orwell = aRecord({
      id: 'orwell',
      title: '1984',
      context: { collection: 'Collection Folio' },
    });

    expect(verdictOf(match('1984 - Folio', undefined, [orwell]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['orwell'],
      partial: true,
    });
  });
});
