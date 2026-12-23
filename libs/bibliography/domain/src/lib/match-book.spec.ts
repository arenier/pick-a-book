import { describe, expect, it } from 'vitest';

import { aRecord, by } from './testing/a-record.js';
import { match, retainedOf, scoresOf, verdictOf } from './testing/matching.js';

const CAMUS_AUTHORITY = 'ark:/12148/cb11894767w';
const laPeste = aRecord({
  id: 'peste',
  title: 'La peste',
  authors: [by('Camus, Albert', 'main', CAMUS_AUTHORITY)],
});
const confirmedPeste = { verdict: 'confirmed', retained: ['peste'] };
const notFound = { verdict: 'not_found', retained: [] };
const laPlace = [
  aRecord({ id: 'place-ernaux', title: 'La place', authors: [by('Ernaux, Annie')] }),
  aRecord({ id: 'place-autre', title: 'La place', authors: [by('Martin, Paul')] }),
];

describe('matchBook, with an author read', () => {
  it('confirms an exact reading', () => {
    expect(verdictOf(match('La Peste', 'Albert Camus', [laPeste]))).toStrictEqual(confirmedPeste);
  });

  it('confirms a reading with a letter missing (FR-003)', () => {
    expect(verdictOf(match('La Pest', 'Albert Camus', [laPeste]))).toStrictEqual(confirmedPeste);
  });

  it('finds nothing when no title is close (FR-004)', () => {
    expect(verdictOf(match('Le Château des nuages', 'Albert Camus', [laPeste]))).toStrictEqual(
      notFound,
    );
  });

  it('sets aside a record whose author contradicts the reading', () => {
    expect(verdictOf(match('La Peste', 'Marguerite Duras', [laPeste]))).toStrictEqual(notFound);
  });

  it('takes the book whose author matches among two works of the same title', () => {
    expect(verdictOf(match('La Place', 'Annie Ernaux', laPlace.toReversed()))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['place-ernaux'],
    });
  });

  it('scores a record 0.7 × title + 0.3 × author', () => {
    const outcome = match('La Pest', 'Albert Camus', [laPeste]);

    expect(scoresOf(retainedOf(outcome).at(0))).toStrictEqual({
      title: 0.875,
      author: 1,
      score: 0.9125,
    });
  });
});

describe('matchBook, the rejected forms of the authorities (research.md §5.4)', () => {
  it('asks for the authorities of a record set aside by its author', () => {
    const outcome = match('La Peste', 'Marguerite Duras', [laPeste]);

    expect(
      outcome.needsAuthorityCheck.map((check) => ({
        record: check.record.id.value,
        authorities: check.authorities.map((authority) => authority.value),
      })),
    ).toStrictEqual([{ record: 'peste', authorities: [CAMUS_AUTHORITY] }]);
  });

  it('does not ask again for authorities whose rejected forms it was given', () => {
    const given = new Map([[CAMUS_AUTHORITY, []]]);

    expect(
      match('La Peste', 'Marguerite Duras', [laPeste], given).needsAuthorityCheck,
    ).toStrictEqual([]);
  });

  it('asks nothing for a record whose authors cite no authority', () => {
    const noAuthority = aRecord({ title: 'La peste', authors: [by('Camus, Albert')] });

    expect(match('La Peste', 'Marguerite Duras', [noAuthority]).needsAuthorityCheck).toStrictEqual(
      [],
    );
  });

  it('confirms through a rejected form of the authority', () => {
    const given = new Map([[CAMUS_AUTHORITY, ['Kamus-Sintès, Albert']]]);

    expect(verdictOf(match('La Peste', 'Albert Kamus-Sintès', [laPeste], given))).toStrictEqual(
      confirmedPeste,
    );
  });
});

describe('matchBook, with the title alone (FR-005)', () => {
  it('confirms a title one work carries', () => {
    expect(verdictOf(match('La Peste', undefined, [laPeste]))).toStrictEqual(confirmedPeste);
  });

  it('scores a record by its title alone', () => {
    const outcome = match('La Pest', undefined, [laPeste]);

    expect(scoresOf(retainedOf(outcome).at(0))).toStrictEqual({
      title: 0.875,
      author: undefined,
      score: 0.875,
    });
  });

  it('is ambiguous between two works of different authors', () => {
    expect(verdictOf(match('La Place', undefined, laPlace))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['place-autre', 'place-ernaux'],
      partial: false,
    });
  });

  it('leaves out a work beyond the margin of the best', () => {
    const place = aRecord({ id: 'place', title: 'La place', authors: [by('Ernaux, Annie')] });
    const plage = aRecord({ id: 'plage', title: 'La plage', authors: [by('Martin, Paul')] });

    expect(verdictOf(match('La Place', undefined, [plage, place]))).toStrictEqual({
      verdict: 'confirmed',
      retained: ['place'],
    });
  });

  it('offers five candidates at most, ranked without a gap', () => {
    const records = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((letter) =>
      aRecord({ title: 'Contes', authors: [by(`Auteur${letter}, ${letter}`)] }),
    );

    const outcome = match('Contes', undefined, records);

    expect(retainedOf(outcome).map((candidate) => candidate.rank)).toStrictEqual([1, 2, 3, 4, 5]);
  });
});

describe('matchBook, two works of unequal scores (research.md §5.6)', () => {
  it('keeps a work within the margin of the best, after it', () => {
    const contes = aRecord({ id: 'contes', title: 'Les contes bleus', authors: [by('Un, A')] });
    const comtes = aRecord({ id: 'comtes', title: 'Les comtes bleus', authors: [by('Deux, B')] });

    expect(verdictOf(match('Les Contes bleus', undefined, [comtes, contes]))).toStrictEqual({
      verdict: 'ambiguous',
      retained: ['contes', 'comtes'],
      partial: false,
    });
  });
});
