import { describe, expect, it } from 'vitest';

import { aRecord, by } from './testing/a-record.js';
import { match } from './testing/matching.js';

const laPeste = aRecord({ id: 'peste', title: 'La peste', authors: [by('Camus, Albert')] });
const records = [
  laPeste,
  aRecord({ id: 'pesteuse', title: 'La pesteuse' }),
  aRecord({ id: 'reste', title: 'Le reste' }),
  aRecord({ id: 'geste', title: 'La geste' }),
  aRecord({ id: 'loin', title: 'Loin de tout' }),
];

// What an attempt keeps for the error analysis (research.md §9, FR-015).
describe('matchBook, the records examined and not retained', () => {
  it('keeps the three best records it did not retain when the book is confirmed', () => {
    const outcome = match('La Peste', 'Albert Camus', records);

    expect(outcome.examined.map((scored) => scored.record.id.value)).toStrictEqual([
      'geste',
      'reste',
      'pesteuse',
    ]);
  });

  it('keeps the three best records when the book is not found', () => {
    const outcome = match('La Peste', 'Marguerite Duras', records);

    expect(outcome.examined.map((scored) => scored.record.id.value)).toStrictEqual([
      'peste',
      'geste',
      'reste',
    ]);
  });

  it('keeps them for an ambiguous book too', () => {
    const outcome = match('La Place', undefined, [
      aRecord({ id: 'place-ernaux', title: 'La place', authors: [by('Ernaux, Annie')] }),
      aRecord({ id: 'place-autre', title: 'La place', authors: [by('Martin, Paul')] }),
      aRecord({ id: 'loin', title: 'Loin de tout' }),
      aRecord({ id: 'plage', title: 'La plage' }),
      aRecord({ id: 'peste', title: 'La peste' }),
      aRecord({ id: 'glace', title: 'La glace' }),
    ]);

    expect(outcome.examined.map((scored) => scored.record.id.value)).toStrictEqual([
      'glace',
      'plage',
      'peste',
    ]);
  });
});

describe('matchBook, the ranks and editions of the records examined', () => {
  it('marks them not retained and numbers them after the retained records', () => {
    const outcome = match('La Peste', 'Albert Camus', records);

    expect(
      outcome.examined.map((scored) => ({ rank: scored.rank, retained: scored.retained })),
    ).toStrictEqual([
      { rank: 2, retained: false },
      { rank: 3, retained: false },
      { rank: 4, retained: false },
    ]);
  });

  it('keeps the editions of the confirmed work it did not take', () => {
    const other = aRecord({ id: 'peste-folio', title: 'La peste', authors: [by('Camus, Albert')] });

    const outcome = match('La Peste', 'Albert Camus', [laPeste, other]);

    expect(outcome.examined.map((scored) => scored.record.id.value)).toStrictEqual(['peste-folio']);
  });
});
