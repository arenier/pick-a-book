import { describe, expect, it } from 'vitest';

import type { RecordContext } from './catalog-record.js';
import { aRecord, by } from './testing/a-record.js';
import { match, verdictOf } from './testing/matching.js';

/** A numbered record of one author, whose identifier the expectations name. */
const numbered = (id: string, title: string, context: RecordContext) =>
  aRecord({ id, title, authors: [by('Auteur, Anne')], context });

const confirmed = (id: string) => ({ verdict: 'confirmed', retained: [id] });
const ambiguous = (...ids: string[]) => ({ verdict: 'ambiguous', retained: ids, partial: false });

describe('matchBook, a volume that has a title of its own (FR-007)', () => {
  const swann = 'Du côté de chez Swann';
  const bare = numbered('a-bare', swann, {});
  const first = numbered('b-first', swann, { series: 'À la recherche du temps perdu', volume: 1 });
  const collected = numbered('c-collected', swann, { series: 'Collection Blanche', volume: 26 });

  it('is one work with an edition that carries no number', () => {
    expect(verdictOf(match(swann, undefined, [first, bare]))).toStrictEqual(confirmed('a-bare'));
  });

  it('is one work with an edition another collection numbers otherwise', () => {
    expect(verdictOf(match(swann, undefined, [collected, first]))).toStrictEqual(
      confirmed('b-first'),
    );
  });

  it('is represented by the edition that carries the number read, even less alike', () => {
    const lessAlike = numbered('b-less-alike', 'Du côté de chez M. Swann', {
      series: 'À la recherche du temps perdu',
      volume: 1,
    });

    expect(verdictOf(match(`${swann} (tome 1)`, undefined, [bare, lessAlike]))).toStrictEqual(
      confirmed('b-less-alike'),
    );
  });

  it('leaves the user the original and the adaptation that carries the number read', () => {
    const novel = aRecord({ id: 'novel', title: swann, authors: [by('Proust, Marcel')] });
    const comic = aRecord({
      id: 'comic',
      title: swann,
      authors: [by('Heuet, Stéphane'), by('Proust, Marcel', 'secondary')],
      context: { series: 'À la recherche du temps perdu', volume: 1 },
    });

    expect(verdictOf(match(`${swann} (tome 1)`, 'Marcel Proust', [comic, novel]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['novel', 'comic'],
      partial: true,
    });
  });
});

describe('matchBook, a volume whose title is the name of its series (FR-007)', () => {
  const first = numbered('eternels-1', 'Éternels', { series: 'Éternels', volume: 1 });
  const third = numbered('eternels-3', 'Éternels', { series: 'Éternels', volume: 3 });
  const bare = numbered('eternels', 'Éternels', {});

  it('stays apart from another volume and from a record with no number', () => {
    expect(verdictOf(match('Éternels', undefined, [bare, first, third]))).toStrictEqual(
      ambiguous('eternels', 'eternels-1', 'eternels-3'),
    );
  });

  it.each(['Éternels (tome 3)', 'Éternels (III)', 'Éternels 3'])(
    'is the one « %s » designates',
    (read) => {
      expect(verdictOf(match(read, undefined, [first, third]))).toStrictEqual(
        confirmed('eternels-3'),
      );
    },
  );

  it('is recognised when the series carries its statement of responsibility', () => {
    const title = 'Œuvres complètes';
    const series = "Œuvres complètes / d'Albert Camus";
    const second = numbered('oeuvres-2', title, { series, volume: 2 });
    const whole = numbered('oeuvres', title, {});

    expect(verdictOf(match(title, undefined, [whole, second]))).toStrictEqual(
      ambiguous('oeuvres', 'oeuvres-2'),
    );
  });

  it('stays apart when the record names no series', () => {
    const volumes = [1, 2].map((volume) => numbered(`naruto-${volume}`, 'Naruto', { volume }));

    expect(verdictOf(match('Naruto', undefined, volumes))).toStrictEqual(
      ambiguous('naruto-1', 'naruto-2'),
    );
  });
});

describe('matchBook, two volumes never joined (FR-007)', () => {
  it('keeps apart two numbers of one series, whatever their title', () => {
    const series = 'Œuvres de Victor Hugo';
    const parts = [3, 4].map((volume) =>
      numbered(`miserables-${volume}`, 'Les Misérables', { series, volume }),
    );

    expect(verdictOf(match('Les Misérables', undefined, parts))).toStrictEqual(
      ambiguous('miserables-3', 'miserables-4'),
    );
  });

  // Each collected edition is one work with the volume of its number, and with the other edition.
  it('does not join them through editions that resemble both', () => {
    const records = [
      numbered('a', 'Éternels', { series: 'Éternels', volume: 1 }),
      numbered('b', 'Éternels', { series: 'Collection Blanche', volume: 1 }),
      numbered('c', 'Éternels', { series: 'Collection Noire', volume: 2 }),
      numbered('d', 'Éternels', { series: 'Éternels', volume: 2 }),
    ];

    expect(verdictOf(match('Éternels', undefined, records))).toStrictEqual(ambiguous('a', 'c'));
  });
});
