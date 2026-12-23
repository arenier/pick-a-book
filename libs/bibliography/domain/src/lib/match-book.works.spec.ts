import { describe, expect, it } from 'vitest';

import { aRecord, by } from './testing/a-record.js';
import { match, verdictOf } from './testing/matching.js';

describe('matchBook, grouping by work (FR-007)', () => {
  const queneau = by('Queneau, Raymond');
  const seventeen = aRecord({ id: '17', title: '17 lunes', authors: [by('Garcia, Kami')] });
  const eighteen = aRecord({ id: '18', title: '18 lunes', authors: [by('Garcia, Kami')] });

  it('confirms a work found in several editions', () => {
    const first = aRecord({ id: 'style-1', title: 'Exercices de style', authors: [queneau] });
    const second = aRecord({
      id: 'style-2',
      title: 'Exercices de style : nouvelle édition',
      authors: [queneau],
    });

    expect(verdictOf(match('Exercices de style', undefined, [second, first]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['style-1'],
    });
  });

  it('confirms a work one edition writes without its initial article', () => {
    const articled = aRecord({
      id: 'cuisine-1',
      title: 'La cuisine évasion',
      authors: [by('Martin, Paul')],
    });
    const bare = aRecord({
      id: 'cuisine-2',
      title: 'Cuisine évasion',
      authors: [by('Martin, Paul')],
    });

    expect(verdictOf(match('Cuisine évasion', undefined, [articled, bare]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['cuisine-1'],
    });
  });

  it('never takes « 18 lunes » for « 17 lunes »', () => {
    expect(verdictOf(match('17 lunes', undefined, [eighteen, seventeen]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['17'],
    });
  });

  it('keeps apart two titles that differ by a number', () => {
    expect(verdictOf(match('17 lunes - 18 lunes', undefined, [seventeen, eighteen]))).toStrictEqual(
      { verdict: 'ambiguous', retained: ['17', '18'], partial: true },
    );
  });
});

describe('matchBook, a volume that collects a work with another (FR-007)', () => {
  it('stays apart from the work alone', () => {
    const sartre = by('Sartre, Jean-Paul');
    const title = "L'existentialisme est un humanisme";
    const work = aRecord({ id: 'work', title, authors: [sartre] });
    const collected = aRecord({ id: 'collected', title: `Le mur ; ${title}`, authors: [sartre] });

    expect(verdictOf(match(title, 'Jean-Paul Sartre', [collected, work]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['work', 'collected'],
      partial: false,
    });
  });
});

describe('matchBook, the representative record of a work (FR-020)', () => {
  it('takes the record whose main authors are the ones read', () => {
    const title = 'Le mystère des pavots blancs';
    const comic = aRecord({
      id: 'ark:/12148/cb0001',
      title,
      authors: [by('Vernes, Henri'), by('Coria, William')],
    });
    const novel = aRecord({ id: 'ark:/12148/cb0002', title, authors: [by('Vernes, Henri')] });

    expect(verdictOf(match(title, 'Henri Vernes', [comic, novel]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['ark:/12148/cb0002'],
    });
  });

  it('groups an adaptation with the original it names, and retains the original', () => {
    const title = 'Le mystère des pavots blancs';
    const springer = by('Springer, Nancy');
    const comic = aRecord({
      id: 'ark:/12148/cb0001',
      title,
      authors: [by('Blasco, Serena'), by('Springer, Nancy', 'secondary')],
    });
    const novel = aRecord({ id: 'ark:/12148/cb0002', title, authors: [springer] });

    expect(verdictOf(match(title, 'Nancy Springer', [comic, novel]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['ark:/12148/cb0002'],
    });
  });
});

describe('matchBook, the edition that explains the whole reading (FR-007)', () => {
  const camus = by('Camus, Albert');
  const other = aRecord({ id: 'ark:/12148/cb0001', title: 'La peste', authors: [camus] });

  it('takes it among equal editions, whatever their ARK', () => {
    const folio = aRecord({
      id: 'ark:/12148/cb0002',
      title: 'La peste',
      authors: [camus],
      context: { collection: 'Folio' },
    });

    expect(verdictOf(match('La Peste - Folio', 'Albert Camus', [other, folio]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['ark:/12148/cb0002'],
    });
  });
});

describe('matchBook, the authors two records of one work share', () => {
  it('keeps apart two works that share only a translator', () => {
    const translator = by('Vassallo, Rose-Marie', 'secondary');
    const one = aRecord({
      id: 'ark:/12148/cb0001',
      title: 'Le secret',
      authors: [by('Martin, Ann'), translator],
    });
    const other = aRecord({
      id: 'ark:/12148/cb0002',
      title: 'Le secret',
      authors: [by('Dubois, Paul'), translator],
    });

    expect(verdictOf(match('Le Secret', undefined, [one, other]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['ark:/12148/cb0001', 'ark:/12148/cb0002'],
      partial: false,
    });
  });

  it('breaks a tie by the smallest ARK, never by the order of the answer', () => {
    const perec = by('Perec, Georges');
    const later = aRecord({ id: 'ark:/12148/cb0009', title: 'Les choses', authors: [perec] });
    const earlier = aRecord({ id: 'ark:/12148/cb0003', title: 'Les choses', authors: [perec] });

    expect(verdictOf(match('Les Choses', 'Georges Perec', [later, earlier]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['ark:/12148/cb0003'],
    });
  });
});

describe('matchBook, series and segments (FR-004, FR-019)', () => {
  const riordan = by('Riordan, Rick');
  const read = 'Percy Jackson - La Mer des Monstres';
  const volume = aRecord({
    id: 'mer-des-monstres',
    title: 'La mer des monstres',
    authors: [riordan],
    context: { series: 'Percy Jackson', volume: 2 },
  });
  const confirmedVolume = { verdict: 'confirmed', retained: ['mer-des-monstres'] };

  it('confirms a segment the record explains by its context', () => {
    expect(verdictOf(match(read, 'Rick Riordan', [volume]))).toStrictEqual(confirmedVolume);
  });

  it('does not confirm a segment the record leaves unexplained', () => {
    const bare = aRecord({ id: 'mer-seule', title: 'La mer des monstres', authors: [riordan] });

    expect(verdictOf(match(read, 'Rick Riordan', [bare]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['mer-seule'],
      partial: true,
    });
  });

  it('prefers the volume that names the series read to the series alone', () => {
    const series = aRecord({ id: 'percy-jackson', title: 'Percy Jackson', authors: [riordan] });

    expect(verdictOf(match(read, 'Rick Riordan', [series, volume]))).toStrictEqual(confirmedVolume);
  });
});

describe('matchBook, a title that is also the name of a series (FR-019, FR-020)', () => {
  const camus = by('Camus, Albert');
  const adapted = [by('Kurumado, Ryōta'), by('Camus, Albert', 'secondary')];
  const novel = aRecord({ id: 'ark:/12148/cb9999', title: 'La peste', authors: [camus] });
  const mangas = [1, 2, 3, 4, 5].map((volume) =>
    aRecord({
      id: `ark:/12148/cb000${volume}`,
      title: 'La peste',
      authors: adapted,
      context: { series: 'La peste', volume },
    }),
  );

  it('offers the novel before the volumes of its adaptation, whatever their number', () => {
    expect(verdictOf(match('La Peste', 'Albert Camus', [...mangas, novel]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['ark:/12148/cb9999', ...mangas.slice(0, 4).map((manga) => manga.id.value)],
      partial: false,
    });
  });

  it('takes the volume of the adaptation when its number is read', () => {
    expect(verdictOf(match('La Peste (tome 2)', 'Albert Camus', [novel, ...mangas]))).toStrictEqual(
      { verdict: 'confirmed', retained: ['ark:/12148/cb0002'] },
    );
  });
});

describe('matchBook, a volume read (FR-019)', () => {
  const confirmedThird = { verdict: 'confirmed', retained: ['eternels-3'] };

  it('sets aside a volume other than the one read', () => {
    const first = aRecord({ id: 'eternels-1', title: 'Éternels', context: { volume: 1 } });
    const third = aRecord({ id: 'eternels-3', title: 'Éternels', context: { volume: 3 } });

    expect(verdictOf(match('Éternels (tome 3)', undefined, [first, third]))).toStrictEqual(
      confirmedThird,
    );
  });

  it('finds a volume by its series and its number', () => {
    const third = aRecord({
      id: 'eternels-3',
      title: 'Le retour',
      context: { series: 'Éternels', volume: 3 },
    });

    expect(verdictOf(match('Éternels (tome 3)', undefined, [third]))).toStrictEqual(confirmedThird);
  });

  it('does not confirm a record that carries no volume when one was read', () => {
    const dune = aRecord({ id: 'dune', title: 'Dune', authors: [by('Herbert, Frank')] });

    expect(verdictOf(match('Dune T2', 'Frank Herbert', [dune]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['dune'],
      partial: true,
    });
  });

  it('confirms the volume a record writes in its title only', () => {
    const second = aRecord({ id: 'dune-2', title: 'Dune', titleComplement: 'tome 2' });

    expect(verdictOf(match('Dune T2', undefined, [second]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['dune-2'],
    });
  });
});

describe('matchBook, a volume of another series (FR-004)', () => {
  // The fifth volume of the collected edition holds other chapters than « Naruto T5 ».
  it('does not take its number for the volume read', () => {
    const collected = aRecord({
      id: 'integrale-5',
      title: 'Naruto',
      titleComplement: "l'intégrale. Tome 5",
    });

    expect(verdictOf(match('Naruto T5', undefined, [collected]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['integrale-5'],
      partial: true,
    });
  });
});

describe('matchBook, a number that belongs to the title (FR-003)', () => {
  it.each([
    ["2001 : l'odyssée de l'espace", { title: "2001, l'odyssée de l'espace" }],
    ['Vol 714 pour Sydney', { title: 'Vol 714 pour Sydney', context: { volume: 22 } }],
    ['1984 - Folio', { title: '1984', context: { collection: 'Folio' } }],
    ['Dune T2', { title: 'Dune 2' }],
  ])('confirms « %s »', (read, fields) => {
    const record = aRecord({ id: 'numbered', ...fields });

    expect(verdictOf(match(read, undefined, [record]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['numbered'],
    });
  });

  it('never takes the volume for a segment left unexplained', () => {
    const series = aRecord({ id: 'naruto', title: 'Naruto', context: { volume: 5 } });

    expect(verdictOf(match('Naruto - 2', undefined, [series]))).toStrictEqual({
      verdict: 'not_found',
      retained: [],
    });
  });
});
