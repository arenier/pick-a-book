import { describe, expect, it } from 'vitest';

import type { CatalogRecordFields } from './catalog-record.js';
import { aRecord, by } from './testing/a-record.js';
import { match, verdictOf } from './testing/matching.js';

const confirmed = (id: string) => ({ verdict: 'confirmed', retained: [id] });
const ambiguous = (...ids: string[]) => ({ verdict: 'ambiguous', retained: ids, partial: false });

const guide = (
  id: string,
  series: string,
  volume: number,
  authors: CatalogRecordFields['authors'],
) => aRecord({ id, title: 'Espagne', authors, context: { series, volume } });

describe('matchBook, an original and an adaptation that carries a number (FR-005)', () => {
  const swann = 'Du côté de chez Swann';
  const proust = by('Proust, Marcel');
  const novel = aRecord({ id: 'z-novel', title: swann, authors: [proust] });
  const cosigned = aRecord({
    id: 'b-cosigned',
    title: swann,
    authors: [proust, by('Tadié, Jean-Yves')],
  });
  const comic = aRecord({
    id: 'a-comic',
    title: swann,
    authors: [by('Heuet, Stéphane'), by('Proust, Marcel', 'secondary')],
    context: { series: 'À la recherche du temps perdu', volume: 1 },
  });

  it.each([
    ['no author, no number', swann, undefined, false],
    ['no author, the number', `${swann} (tome 1)`, undefined, true],
    ['both authors', swann, 'Marcel Proust - Stéphane Heuet', false],
  ])('leaves both to the user when the reading names %s', (_case, title, author, partial) => {
    expect(verdictOf(match(title, author, [comic, novel]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['a-comic', 'z-novel'],
      partial,
    });
  });

  // Neither record is the one read: the smallest ARK would confirm the adaptation.
  it('leaves both to the user when the author read is but one of those the original names', () => {
    expect(verdictOf(match(swann, 'Marcel Proust', [comic, cosigned]))).toStrictEqual(
      ambiguous('a-comic', 'b-cosigned'),
    );
  });

  it('retains the original when one of its editions names one more author', () => {
    expect(verdictOf(match(swann, 'Marcel Proust', [comic, cosigned, novel]))).toStrictEqual(
      confirmed('z-novel'),
    );
  });

  it('retains the original when its author alone is read', () => {
    expect(verdictOf(match(swann, 'Marcel Proust', [comic, novel]))).toStrictEqual(
      confirmed('z-novel'),
    );
  });
});

describe('matchBook, an adaptation the reading may name (FR-005)', () => {
  // « 2001 »: the novel names Kubrick for his script, and the film may be what was read.
  it('leaves it to the user when a name read is no main author of the original', () => {
    const clarke = by('Clarke, Arthur C.', 'secondary');
    const kubrick = by('Kubrick, Stanley', 'secondary');
    const novel = aRecord({
      id: 'novel',
      title: '2001',
      authors: [by('Clarke, Arthur C.'), kubrick],
    });
    const film = aRecord({
      id: 'film',
      title: '2001',
      authors: [kubrick, clarke],
      context: { series: 'Collection Science-fiction', volume: 26 },
    });

    expect(
      verdictOf(match('2001', 'Stanley Kubrick - Arthur C. Clarke', [film, novel])),
    ).toStrictEqual(ambiguous('novel', 'film'));
  });

  // The form of the recorded comic `cb43412440m`: its illustrator is not a main author.
  it('leaves it to the user when its illustrator was read', () => {
    const title = 'La mer des monstres';
    const novel = aRecord({ id: 'novel', title, authors: [by('Riordan, Rick')] });
    const comic = aRecord({
      id: 'comic',
      title,
      authors: [
        by('Venditti, Robert'),
        by('Futaki, Attila', 'secondary'),
        by('Riordan, Rick', 'secondary'),
      ],
      context: { series: 'Percy Jackson', volume: 2 },
    });

    expect(verdictOf(match(title, 'Rick Riordan, Attila Futaki', [comic, novel]))).toStrictEqual(
      ambiguous('novel', 'comic'),
    );
  });
});

describe('matchBook, an original and an adaptation beside what the reading says (FR-005)', () => {
  const swann = 'Du côté de chez Swann';
  const search = 'À la recherche du temps perdu';
  const proust = by('Proust, Marcel');
  const asSecondary = by('Proust, Marcel', 'secondary');

  it('leaves it to the user when only another work names the author read alone', () => {
    const records = [
      aRecord({
        id: 'comic',
        title: swann,
        authors: [by('Heuet, Stéphane'), asSecondary],
        context: { series: search, volume: 1 },
      }),
      aRecord({ id: 'novel', title: swann, authors: [proust, by('Tadié, Jean-Yves')] }),
      aRecord({ id: 'whole', title: search, authors: [proust] }),
    ];

    expect(verdictOf(match(`${search} - ${swann}`, 'Marcel Proust', records))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['comic', 'novel'],
      partial: true,
    });
  });

  it('gives way to the original that carries the number read', () => {
    const novel = aRecord({
      id: 'novel',
      title: swann,
      authors: [proust],
      context: { series: search, volume: 1 },
    });
    const comic = aRecord({ id: 'comic', title: swann, authors: [by('Heuet, S.'), asSecondary] });

    expect(verdictOf(match(`${swann} (tome 1)`, 'Marcel Proust', [comic, novel]))).toStrictEqual(
      confirmed('novel'),
    );
  });
});

describe('matchBook, two numbered records that name no main author (FR-005)', () => {
  it.each([
    ['nobody', []],
    ['only the same translator', [by('Martin, Anne', 'secondary')]],
  ])('leaves both to the user when they name %s', (_case, authors) => {
    const guides = [guide('a', 'Guides Voir', 12, authors), guide('b', 'Guides bleus', 5, authors)];

    expect(verdictOf(match('Espagne', undefined, guides))).toStrictEqual(ambiguous('a', 'b'));
  });
});
