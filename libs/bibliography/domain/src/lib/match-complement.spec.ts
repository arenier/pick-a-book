import { describe, expect, it } from 'vitest';

import type { ComplementVolume } from './book-complement.js';
import type { CatalogRecord } from './catalog-record.js';
import { matchComplement } from './match-complement.js';
import { MatchingSettings } from './matching-settings.js';
import { aRecord, by } from './testing/a-record.js';

const SUMMARY =
  'Un résumé inventé, assez long pour dire de quoi parle le livre : une île, ses marées et ceux qui les comptent.';

const aVolume = (fields: Partial<ComplementVolume> = {}): ComplementVolume => ({
  title: 'Les jardins de sel',
  authors: ['Odile Varenne'],
  summary: SUMMARY,
  link: 'https://books.example/volume',
  ...fields,
});

const varenne = [by('Varenne, Odile (1931-2004)')];
const JARDINS = aRecord({ title: 'Les jardins de sel', authors: varenne });
const JOURNAL = aRecord({ title: 'Journal', titleComplement: '1931-1934', authors: varenne });
const WHOLE = aRecord({ title: 'Les marées', titleComplement: "l'intégrale", authors: varenne });
/** The title of the record is the series': only the number tells its volumes apart. */
const ETERNELS_3 = aRecord({ title: 'Éternels', authors: varenne, context: { volume: 3 } });
/** The volume has a title of its own, which is enough to know it. */
const MONSTRES = aRecord({
  title: 'La mer des monstres',
  authors: varenne,
  context: { series: 'Percy Jackson', volume: 2 },
});
const VOL_714 = aRecord({
  title: 'Vol 714 pour Sydney',
  authors: varenne,
  context: { series: 'Les aventures de Tintin', volume: 22 },
});

/** The summary retained for a record among volumes. */
const summaryFor = (record: CatalogRecord, ...volumes: readonly ComplementVolume[]) =>
  matchComplement(record, volumes, MatchingSettings.defaults())?.summary;

// FR-014: the rule of the reconciliation, the volume standing for the reading.
describe('matchComplement, for the same book', () => {
  it.each([
    ['its exact title', {}],
    ['another case and no accent', { title: 'LES JARDINS DE SEL' }],
    ['a subtitle the record does not have', { subtitle: 'roman' }],
    ['a second author', { authors: ['Odile Varenne', 'Paul Martin'] }],
  ])('retains it under %s', (_case, fields) => {
    expect(summaryFor(JARDINS, aVolume(fields))).toBe(SUMMARY);
  });

  it.each([
    ['in one title', { title: 'Sapiens - Une brève histoire du sel' }],
    ['in two', { title: 'Sapiens', subtitle: 'Une brève histoire du sel' }],
  ])('retains it with its complement written %s', (_case, fields) => {
    const sapiens = aRecord({
      title: 'Sapiens',
      titleComplement: 'une brève histoire du sel',
      authors: varenne,
    });

    expect(summaryFor(sapiens, aVolume(fields))).toBe(SUMMARY);
  });

  it('retains the first that has a summary, among the editions of the book', () => {
    const { summary: _none, ...bare } = aVolume();
    const second = aVolume({ summary: `${SUMMARY} Et la suite.` });

    expect(summaryFor(JARDINS, bare, aVolume(), second)).toBe(SUMMARY);
  });
});

describe('matchComplement, for the same volume of a series', () => {
  it.each([
    [ETERNELS_3, { title: 'Éternels, tome 3' }],
    [ETERNELS_3, { title: 'Éternels (Tome 3)' }],
    [ETERNELS_3, { title: 'Éternels 3' }],
    [ETERNELS_3, { title: 'Éternels', subtitle: 'Tome 3' }],
    [MONSTRES, { title: 'La mer des monstres' }],
    [MONSTRES, { title: 'Percy Jackson - Tome 2', subtitle: 'La mer des monstres' }],
    [MONSTRES, { title: 'La mer des monstres', subtitle: 'Percy Jackson - Tome 2' }],
    [VOL_714, { title: 'Vol 714 pour Sydney' }],
  ])('retains it: %#', (record, fields) => {
    expect(summaryFor(record, aVolume(fields))).toBe(SUMMARY);
  });
});

describe('matchComplement, for another volume', () => {
  it.each([
    [ETERNELS_3, { title: 'Éternels, tome 2' }],
    [ETERNELS_3, { title: 'Éternels 2' }],
    [ETERNELS_3, { title: 'Éternels', subtitle: 'Tome 2' }],
    [ETERNELS_3, { title: 'Éternels' }],
    [MONSTRES, { title: 'Percy Jackson - Tome 1', subtitle: 'Le voleur de foudre' }],
    [MONSTRES, { title: 'Percy Jackson - Tome 2', subtitle: 'Le voleur de foudre' }],
    [MONSTRES, { title: 'Percy Jackson' }],
    [JARDINS, { title: 'Les jardins de sel, tome 2' }],
    [JARDINS, { title: 'Les jardins de sel 2' }],
    [JARDINS, { subtitle: 'Tome 2' }],
    [JOURNAL, { title: 'Journal', subtitle: '1939-1944' }],
    [JOURNAL, { title: 'Journal' }],
  ])('retains none: %#', (record, fields) => {
    expect(summaryFor(record, aVolume(fields))).toBeUndefined();
  });
});

describe('matchComplement, for another book', () => {
  it.each([
    ['another author', { authors: ['Renaud Camus'] }],
    ['an author of the same surname', { authors: ['Paul Varenne'] }],
    ['no author', { authors: [] }],
    // An adaptation names whoever wrote it first, then the author of the original.
    ['its author named second', { authors: ['Paul Martin', 'Odile Varenne'] }],
    ['another title', { title: 'Les jardins de pierre' }],
    ['the whole series in one', { subtitle: "L'intégrale" }],
    ['a study of it', { subtitle: 'Fiche de lecture' }],
    ['its graphic novel', { title: 'Les jardins de sel - Le roman graphique' }],
  ])('retains none with %s', (_case, fields) => {
    expect(summaryFor(JARDINS, aVolume(fields))).toBeUndefined();
  });

  it('retains the whole series when that is the book', () => {
    const whole = { title: 'Les marées', subtitle: "L'intégrale" };

    expect(summaryFor(WHOLE, aVolume(whole))).toBe(SUMMARY);
    expect(summaryFor(WHOLE, aVolume({ title: 'Les marées' }))).toBeUndefined();
  });

  // The novel has no summary: the graphic novel must not lend it its own.
  it('retains no adaptation in place of a book without a summary', () => {
    const { summary: _none, ...novel } = aVolume();
    const graphicNovel = aVolume({ authors: ['Paul Martin', 'Odile Varenne'] });

    expect(summaryFor(JARDINS, novel, graphicNovel)).toBeUndefined();
  });

  it('passes over a volume whose summary is only a label', () => {
    const labelled = aVolume({ summary: 'Analyse : roman inventé.' });

    expect(summaryFor(JARDINS, labelled, aVolume())).toBe(SUMMARY);
  });

  // A title alone is weak evidence, and nothing here asks the user to confirm it.
  it('retains none for a record that names nobody', () => {
    expect(summaryFor(aRecord({ title: 'Les jardins de sel' }), aVolume())).toBeUndefined();
  });
});
