import {
  AuthorityId,
  CatalogQuery,
  MatchingSettings,
  ReadBook,
  matchBook,
  type CatalogFormat,
  type MatchOutcome,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { RecordedBnf } from '../testing/bnf-recordings.js';
import { BnfAuthorityAdapter } from './bnf-authority.adapter.js';
import { BnfSruCatalogAdapter } from './bnf-sru-catalog.adapter.js';

/**
 * The recorded answers of the BnF read by the adapter, then judged by the domain with the
 * default settings: each case of ADR 0014 keeps its verdict, and no witness is confirmed. A
 * change of settings that breaks one shows here (research.md §5).
 */

const never = new AbortController().signal;
const catalog = new BnfSruCatalogAdapter(new RecordedBnf().fetch);

interface Asked {
  readonly title?: string;
  readonly author?: string;
  readonly format?: CatalogFormat;
}

async function judged(
  asked: Asked,
  read: { title: string; author?: string },
): Promise<MatchOutcome> {
  const format = asked.format ?? 'full';
  const query = unwrap(
    CatalogQuery.of({ ...asked, format, maxRecords: format === 'full' ? 20 : 100 }),
  );
  const page = unwrap(await catalog.search(query, never));
  return matchBook(
    unwrap(ReadBook.of(read.title, read.author)),
    page.records,
    MatchingSettings.defaults(),
  );
}

/** The verdict, and the record a confirmation retained. */
function verdictOf(outcome: MatchOutcome) {
  return outcome.verdict === 'confirmed'
    ? [outcome.verdict, outcome.retained.record.id.value]
    : [outcome.verdict];
}

/** Each case: what the cascade asked, what the spine read, the verdict expected. */
const CONFIRMED = [
  [
    'a series and a volume, by a segment',
    { title: 'La Mer des Monstres' },
    { title: 'Percy Jackson - La Mer des Monstres' },
    ['confirmed', 'ark:/12148/cb41057542n'],
  ],
  [
    'a series and a volume, by title and author',
    { title: 'Percy Jackson La Mer des Monstres', author: 'Rick Riordan' },
    { title: 'Percy Jackson - La Mer des Monstres', author: 'Rick Riordan' },
    ['confirmed', 'ark:/12148/cb41057542n'],
  ],
  [
    'a number that tells two works apart',
    { title: '17 lunes', author: 'Kami Garcia' },
    { title: '17 lunes', author: 'Kami Garcia' },
    ['confirmed', 'ark:/12148/cb423302113'],
  ],
  [
    'the edition whose collection was read, among editions of one work',
    { title: '17 lunes', author: 'Kami Garcia' },
    { title: '17 lunes - Le livre de poche', author: 'Kami Garcia' },
    ['confirmed', 'ark:/12148/cb42678043f'],
  ],
  [
    'the other number of the pair',
    { title: '18 lunes', author: 'Kami Garcia' },
    { title: '18 lunes', author: 'Kami Garcia' },
    ['confirmed', 'ark:/12148/cb42540662n'],
  ],
  [
    'a volume mention read on the spine',
    { title: 'Éternels', author: 'Alyson Noël' },
    { title: 'Éternels (tome 3)', author: 'Alyson Noël' },
    ['confirmed', 'ark:/12148/cb423494549'],
  ],
  [
    'a volume read with no word that says so',
    { title: 'Éternels 3', author: 'Alyson Noël' },
    { title: 'Éternels 3', author: 'Alyson Noël' },
    ['confirmed', 'ark:/12148/cb423494549'],
  ],
  [
    'a volume in Roman numerals, never the series alone',
    { title: 'Éternels', author: 'Alyson Noël' },
    { title: 'Éternels (III)', author: 'Alyson Noël' },
    ['confirmed', 'ark:/12148/cb423494549'],
  ],
  [
    'a volume by its title and its Roman numeral',
    { title: 'Hollow City', author: 'Riggs' },
    { title: 'Hollow City (II)', author: 'Riggs' },
    ['confirmed', 'ark:/12148/cb43835121b'],
  ],
  [
    'a volume whose spine also carries the number of its collection',
    { title: 'La Mer des Monstres' },
    { title: 'La Mer des Monstres (1495)', author: 'Rick Riordan' },
    ['confirmed', 'ark:/12148/cb41057542n'],
  ],
  [
    'a title that asks a question',
    { title: 'Qui es-tu Alaska ?', author: 'John Green' },
    { title: 'Qui es-tu Alaska ?', author: 'John Green' },
    ['confirmed', 'ark:/12148/cb411348597'],
  ],
  [
    'a novel and its comic adaptation under one title',
    { title: 'Le Mystère des pavots blancs', author: 'Nancy Springer' },
    { title: 'Le Mystère des pavots blancs', author: 'Nancy Springer' },
    ['confirmed', 'ark:/12148/cb41262228m'],
  ],
  [
    'an illustrator named with the author',
    { title: "L'Œil du loup", author: 'D. Pennac' },
    { title: "L'Œil du loup", author: 'D. Pennac - J. Ferrandez' },
    ['confirmed', 'ark:/12148/cb347623867'],
  ],
  [
    'many editions of one work',
    { title: 'Exercices de style', author: 'Raymond Queneau' },
    { title: 'Exercices de style', author: 'Raymond Queneau' },
    ['confirmed', 'ark:/12148/cb32550199q'],
  ],
  [
    'a misspelt title, by the author alone',
    { author: 'Antoine de Saint-Exupéry', format: 'light' },
    { title: 'Le Petit Prinse', author: 'Antoine de Saint-Exupéry' },
    ['confirmed', 'ark:/12148/cb32597564p'],
  ],
  [
    'a misspelt title, by an author whose page holds multilingual records',
    { author: 'Jean-Paul Sartre', format: 'light' },
    { title: 'La Nauzée', author: 'Jean-Paul Sartre' },
    ['confirmed', 'ark:/12148/cb32604863r'],
  ],
  [
    'a misspelt title whose records carry a mention of edition',
    { author: 'Antoine de Saint-Exupéry', format: 'light' },
    { title: 'Letres à sa mère', author: 'Antoine de Saint-Exupéry' },
    ['confirmed', 'ark:/12148/cb355460006'],
  ],
  [
    'a misspelt title, by an author the catalogue writes with initials',
    { author: 'J.K. Rowling', format: 'light' },
    { title: 'Harry Potter et la chanbre des secrets', author: 'J.K. Rowling' },
    ['confirmed', 'ark:/12148/cb38844604p'],
  ],
] as const;

describe('the BnF and the matching rule, on the cases of ADR 0014', () => {
  it.each(CONFIRMED)('confirms %s', async (_case, asked, read, verdict) => {
    expect(verdictOf(await judged(asked, read))).toStrictEqual(verdict);
  });
});

/** The verdict, and every record it retains, best first. */
const retainedBy = (outcome: MatchOutcome) =>
  outcome.verdict === 'ambiguous'
    ? [outcome.verdict, ...outcome.candidates.map((candidate) => candidate.record.id.value)]
    : verdictOf(outcome);

describe('the BnF and the matching rule, a novel and its manga in four volumes (FR-020)', () => {
  it('offers the novel first when the reading names no volume', async () => {
    const outcome = await judged(
      { title: 'La Peste', author: 'Albert Camus' },
      { title: 'La Peste', author: 'Albert Camus' },
    );

    // The novel, then the four volumes: they stay distinct works (research.md §5.6).
    expect(retainedBy(outcome)).toStrictEqual([
      'ambiguous',
      'ark:/12148/cb319029408',
      'ark:/12148/cb46900168r',
      'ark:/12148/cb46900180m',
      'ark:/12148/cb469755942',
      'ark:/12148/cb470109155',
    ]);
  });
});

describe('the BnF and the matching rule, a volume read and no record that carries it', () => {
  it('leaves the edition without a number to the user', async () => {
    const outcome = await judged(
      { title: 'Les Misérables' },
      { title: 'Les Misérables (tome 2)', author: 'Victor Hugo' },
    );

    expect(retainedBy(outcome)).toStrictEqual(['ambiguous', 'ark:/12148/cb33046369v']);
  });
});

describe('the BnF and the matching rule, a number that belongs to the title', () => {
  it.each(["2001 : l'odyssée de l'espace", "2001, l'odyssée de l'espace"])(
    'confirms « %s », although its collection numbers one edition 26 (FR-007)',
    async (title) => {
      const outcome = await judged(
        { title: "l'odyssée de l'espace", author: 'Arthur C. Clarke' },
        { title, author: 'Arthur C. Clarke' },
      );

      expect(verdictOf(outcome)).toStrictEqual(['confirmed', 'ark:/12148/cb34699859v']);
    },
  );

  it('still offers the edition whose number in its collection was read', async () => {
    const outcome = await judged(
      { title: "l'odyssée de l'espace", author: 'Arthur C. Clarke' },
      { title: "2001, l'odyssée de l'espace T26", author: 'Arthur C. Clarke' },
    );

    expect(retainedBy(outcome)).toStrictEqual([
      'ambiguous',
      'ark:/12148/cb34699859v',
      'ark:/12148/cb399591986',
    ]);
  });
});

describe('the BnF and the matching rule, two works a number tells apart', () => {
  it('never takes « 18 lunes » for « 17 lunes »', async () => {
    const outcome = await judged(
      { title: '18 lunes', author: 'Kami Garcia' },
      { title: '17 lunes', author: 'Kami Garcia' },
    );

    expect(verdictOf(outcome)).toStrictEqual(['not_found']);
  });
});

describe('the BnF and the matching rule, an author under another name (research.md §5.4)', () => {
  const asked = { title: "L'Immeuble Yacoubian", author: 'Alaa El Aswany' };
  const read = { title: "L'Immeuble Yacoubian", author: 'Alaa El Aswany' };

  it('sets the record aside until the authority is asked', async () => {
    const outcome = await judged(asked, read);

    const authorities = outcome.needsAuthorityCheck.flatMap((check) =>
      check.authorities.map((id) => id.value),
    );

    expect([outcome.verdict, [...new Set(authorities)]]).toStrictEqual([
      'not_found',
      ['14623756', '15049935'],
    ]);
  });

  it('confirms the book once the rejected forms of the authority are known', async () => {
    const authorities = new BnfAuthorityAdapter(new RecordedBnf().fetch);
    const forms = unwrap(
      await authorities.rejectedForms(unwrap(AuthorityId.of('14623756')), never),
    );
    const query = unwrap(CatalogQuery.of({ ...asked, maxRecords: 20, format: 'full' }));
    const page = unwrap(await catalog.search(query, never));

    const outcome = matchBook(
      unwrap(ReadBook.of(read.title, read.author)),
      page.records,
      MatchingSettings.defaults(),
      new Map([['14623756', forms]]),
    );

    expect(verdictOf(outcome)).toStrictEqual(['confirmed', 'ark:/12148/cb401096908']);
  });
});

describe('the BnF and the matching rule, the witnesses (none confirmed)', () => {
  const misattributed = { title: 'Les Misérables', author: 'Gustave Flaubert' };
  const madeUp = { title: 'Le Jardin des horloges muettes', author: 'Claire Vauthier' };

  it.each([
    ['a title and an author that do not go together, by both', misattributed, misattributed],
    [
      'a title and an author that do not go together, by the title',
      { title: misattributed.title },
      misattributed,
    ],
    ['a made-up book, by both', madeUp, madeUp],
    ['a made-up book, by the title', { title: madeUp.title }, madeUp],
  ] as const)('finds nothing for %s', async (_case, asked, read) => {
    expect(verdictOf(await judged(asked, read))).toStrictEqual(['not_found']);
  });
});
