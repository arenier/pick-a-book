import { describe, expect, it } from 'vitest';

import type { ComplementVolume } from './book-complement.js';
import { matchComplement } from './match-complement.js';
import { MatchingSettings } from './matching-settings.js';
import { aRecord, by } from './testing/a-record.js';

const aVolume = (fields: Partial<ComplementVolume> = {}): ComplementVolume => ({
  title: 'Les jardins de sel',
  authors: ['Odile Varenne'],
  summary: 'Un résumé inventé.',
  link: 'https://books.example/volume',
  ...fields,
});

const JARDINS = aRecord({
  title: 'Les jardins de sel',
  authors: [by('Varenne, Odile (1931-2004)')],
});
const THIRD_VOLUME = aRecord({
  title: 'Éternels',
  authors: [by('Noël, Alyson')],
  context: { volume: 3 },
});

/** The summary retained for a record among volumes. */
const summaryFor = (record: typeof JARDINS, ...volumes: readonly ComplementVolume[]) =>
  matchComplement(record, volumes, MatchingSettings.defaults())?.summary;

// FR-014: the same rule as the reconciliation, the BnF record standing for the reading.
describe('matchComplement, for a volume of the same book', () => {
  it.each([
    ['its exact title', {}],
    ['another case and no accent', { title: 'LES JARDINS DE SEL' }],
    ['a subtitle', { subtitle: 'roman' }],
    ['a second author', { authors: ['Paul Martin', 'Odile Varenne'] }],
  ])('retains it under %s', (_case, fields) => {
    expect(summaryFor(JARDINS, aVolume(fields))).toBe('Un résumé inventé.');
  });

  it('retains the first that has a summary, among the editions of the book', () => {
    const { summary: _none, ...bare } = aVolume();

    expect(
      summaryFor(
        JARDINS,
        bare,
        aVolume({ summary: 'Le premier.' }),
        aVolume({ summary: 'L’autre.' }),
      ),
    ).toBe('Le premier.');
  });

  it.each(['Éternels, tome 3', 'Éternels (Tome 3)', 'Éternels - Tome 3'])(
    'retains the same volume of a series: %s',
    (title) => {
      expect(summaryFor(THIRD_VOLUME, aVolume({ title, authors: ['Alyson Noël'] }))).toBe(
        'Un résumé inventé.',
      );
    },
  );
});

describe('matchComplement, for a volume of another book', () => {
  it.each([
    ['another author', { authors: ['Renaud Camus'] }],
    ['an author of the same surname', { authors: ['Paul Varenne'] }],
    ['no author', { authors: [] }],
    ['another title', { title: 'Les jardins de pierre' }],
    ['a volume the record does not name', { title: 'Les jardins de sel, tome 2' }],
  ])('retains none with %s', (_case, fields) => {
    expect(summaryFor(JARDINS, aVolume(fields))).toBeUndefined();
  });

  it.each(['Éternels, tome 2', 'Éternels'])('retains none for another volume: %s', (title) => {
    expect(summaryFor(THIRD_VOLUME, aVolume({ title, authors: ['Alyson Noël'] }))).toBeUndefined();
  });

  // A title alone is weak evidence, and nothing here asks the user to confirm it.
  it('retains none for a record that names nobody', () => {
    expect(summaryFor(aRecord({ title: 'Les jardins de sel' }), aVolume())).toBeUndefined();
  });

  it('retains none among no volume', () => {
    expect(summaryFor(JARDINS)).toBeUndefined();
  });
});
