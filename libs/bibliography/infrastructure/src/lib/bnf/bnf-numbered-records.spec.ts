import {
  CatalogRecord,
  MatchingSettings,
  ReadBook,
  matchBook,
  type CatalogRecordFields,
  type ScoredRecord,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { normalizeText } from '@pick-a-book/shared-text-match';
import { describe, expect, it } from 'vitest';

import { recorded } from '../testing/bnf-recordings.js';
import { readSearchResponse } from './sru-response.js';

/**
 * A number never makes a record disappear without a proof (research.md §5.6): over the recorded
 * answers and the records built for the known traps, every record left out for one numbered
 * otherwise has the same main authors, or is not the one the reading names. The proof is written
 * here a second time, on names as the catalogue spells them, not with the functions of the rule.
 */

const settings = MatchingSettings.defaults();
const { titleThreshold, authorThreshold, margin, maxCandidates } = settings.fields;

const surname = (name: string) => normalizeText(name.split(',')[0] ?? name);
const surnamesOf = (record: CatalogRecord, role?: 'main') =>
  record.authors
    .filter((author) => role === undefined || author.role === role)
    .map((author) => surname(author.name));

function haveSameMainAuthors(left: CatalogRecord, right: CatalogRecord): boolean {
  const [leftNames, rightNames] = [surnamesOf(left, 'main'), surnamesOf(right, 'main')];
  return (
    leftNames.length > 0 &&
    new Set([...leftNames, ...rightNames]).size === new Set(leftNames).size &&
    new Set(leftNames).size === new Set(rightNames).size
  );
}

/** Whether the names read are the main authors of `kept` and, for one main author at least, not of `other`. */
function isNamedAlone(names: readonly string[], kept: CatalogRecord, other: CatalogRecord) {
  const areAllRead = (surnames: readonly string[]) =>
    surnames.length > 0 && surnames.every((author) => names.includes(author));
  return (
    areAllRead(surnamesOf(kept, 'main')) &&
    names.every((name) => surnamesOf(kept, 'main').includes(name)) &&
    !areAllRead(surnamesOf(other, 'main'))
  );
}

const isSeriesOf = (series: CatalogRecord, { context }: CatalogRecord) =>
  series.context.volume === undefined &&
  normalizeText(context.series ?? '') === normalizeText(series.title);

interface Reading {
  readonly title: string;
  /** Catalogue names, « Surname, First name »: each is read as its surname. */
  readonly authors: readonly string[];
}

/** The records the verdict leaves out for a number, with no proof that they are the work kept. */
function hiddenWithoutProof({ title, authors }: Reading, records: readonly CatalogRecord[]) {
  const names = authors.map((author) => surname(author));
  const read = unwrap(ReadBook.of(title, names.length === 0 ? undefined : names.join(' - ')));
  const outcome = matchBook(read, records, settings);
  const kept =
    outcome.verdict === 'confirmed'
      ? [outcome.retained]
      : outcome.verdict === 'ambiguous'
        ? outcome.candidates
        : [];
  const best = kept.at(0);
  if (best === undefined || kept.length === maxCandidates) {
    return [];
  }
  const isPlausible = (scored: ScoredRecord) =>
    normalizeText(scored.record.title) === normalizeText(best.record.title) &&
    scored.titleScore.value >= titleThreshold &&
    (scored.authorScore?.value ?? 1) >= authorThreshold &&
    scored.score.value >= best.score.value - margin &&
    (read.volume === undefined ||
      scored.record.context.volume === undefined ||
      scored.record.context.volume === read.volume);
  const isVolumeRead = ({ context }: CatalogRecord) =>
    read.volume !== undefined && context.volume === read.volume;
  const isExplained = (hidden: CatalogRecord) =>
    kept.some(
      ({ record }) =>
        record.context.volume === hidden.context.volume ||
        haveSameMainAuthors(record, hidden) ||
        (isNamedAlone(names, record, hidden) && !isVolumeRead(hidden)) ||
        // The volume read of a series, and the series alone: another rule, older than this one (FR-019).
        (isVolumeRead(record) && isSeriesOf(hidden, record)),
    );
  return outcome.examined
    .filter((scored) => isPlausible(scored) && !isExplained(scored.record))
    .map((scored) => `${title} / ${names.join(' - ')}: ${scored.record.id.value}`);
}

/** A title no spine carries whole is no reading. */
const isReadable = ({ title }: CatalogRecord) => title.length < 200;

/** The readings a page of records suggests: each title, alone and with the names it carries. */
function readingsOf(records: readonly CatalogRecord[]): Reading[] {
  const everyone = [
    ...new Set(records.flatMap((record) => record.authors.map(({ name }) => name))),
  ].slice(0, 6);
  // Alone, and by two: an illustrator is read beside the author.
  const read = everyone.flatMap((name, index) =>
    everyone.slice(index).map((other) => (other === name ? [name] : [name, other])),
  );
  const titles = new Set(
    records
      .filter((record) => isReadable(record))
      .flatMap(({ title, context }) => [title, `${title} (tome ${context.volume ?? 1})`]),
  );
  return [...titles].flatMap((title) => [[], ...read].map((authors) => ({ title, authors })));
}

const aRecord = (fields: Pick<CatalogRecordFields, 'id' | 'title' | 'authors' | 'context'>) =>
  unwrap(CatalogRecord.of({ ...fields, raw: '<record/>', format: 'unimarc' }));
const main = (name: string) => ({ name, role: 'main' }) as const;
const secondary = (name: string) => ({ name, role: 'secondary' }) as const;

const BUILT = {
  'an illustrator read beside the author': [
    aRecord({
      id: 'n',
      title: 'La mer des monstres',
      authors: [main('Riordan, Rick')],
      context: {},
    }),
    aRecord({
      id: 'c',
      title: 'La mer des monstres',
      authors: [main('Venditti, Robert'), secondary('Futaki, Attila'), secondary('Riordan, Rick')],
      context: { series: 'Percy Jackson', volume: 2 },
    }),
  ],
  'an original signed by two': [
    aRecord({
      id: 'c',
      title: 'Du côté de chez Swann',
      authors: [main('Heuet, Stéphane'), secondary('Proust, Marcel')],
      context: { series: 'À la recherche du temps perdu', volume: 1 },
    }),
    aRecord({
      id: 'n',
      title: 'Du côté de chez Swann',
      authors: [main('Proust, Marcel'), main('Tadié, Jean-Yves')],
      context: {},
    }),
    aRecord({
      id: 's',
      title: 'À la recherche du temps perdu',
      authors: [main('Proust, Marcel')],
      context: {},
    }),
  ],
  'two books that name nobody': [
    aRecord({
      id: 'a',
      title: 'Espagne',
      authors: [],
      context: { series: 'Guides Voir', volume: 12 },
    }),
    aRecord({
      id: 'b',
      title: 'Espagne',
      authors: [],
      context: { series: 'Guides bleus', volume: 5 },
    }),
  ],
} as const;

describe('the matching rule, a record left out for one numbered otherwise (FR-005, FR-007)', () => {
  it.each([
    'odyssee-2001',
    'peste-novel-and-manga',
    'pavots',
    'percy-segment',
    'percy-title-and-author',
    'hollow-city',
    'eternels',
    'eternels-3',
    'permuted-title-only',
    'exercices-de-style',
    'lunes-17',
    'lunes-18',
    'pennac-ferrandez',
    'question-mark',
  ] as const)('always has its proof in the answer « %s »', async (name) => {
    const page = unwrap(
      readSearchResponse(await recorded(name), { format: 'full', maxRecords: 20 }),
    );

    expect(readingsOf(page).flatMap((reading) => hiddenWithoutProof(reading, page))).toStrictEqual(
      [],
    );
  });

  it.each(Object.entries(BUILT))('always has its proof among %s', (_case, records) => {
    const together = [...readingsOf(records), ...bySeries(records)];

    expect(together.flatMap((reading) => hiddenWithoutProof(reading, records))).toStrictEqual([]);
  });
});

/** The readings that join the series of a record to its title. */
function bySeries(records: readonly CatalogRecord[]): Reading[] {
  return records.flatMap(({ title, authors, context }) =>
    context.series === undefined
      ? []
      : [
          { title: `${context.series} - ${title}`, authors: [] },
          ...authors.map(({ name }) => ({
            title: `${context.series} - ${title}`,
            authors: [name],
          })),
        ],
  );
}
