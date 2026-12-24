import {
  matchComplement,
  MatchingSettings,
  type CatalogRecord,
  type ComplementVolume,
} from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { normalizeText } from '@pick-a-book/shared-text-match';
import { beforeAll, describe, expect, it } from 'vitest';

import { readSearchResponse } from '../bnf/sru-response.js';
import { recorded } from '../testing/bnf-recordings.js';

const SUMMARY =
  'Un résumé inventé, assez long pour dire de quoi parle le livre : une île, ses marées et ceux qui les comptent.';

/**
 * How a volume of a series is found whichever way Google Books writes it, over the BnF records
 * recorded for the matching: the ones that have a series, a number and a title of their own. The
 * Google side is made up from each record; none of it was ever answered.
 */
const RECORDED = ['percy-title-and-author', 'percy-segment', 'hollow-city', 'pavots'] as const;

interface VolumeOfSeries {
  readonly record: CatalogRecord;
  readonly title: string;
  readonly series: string;
  readonly number: number;
  readonly author: string;
}

const spokenName = (filed: string) =>
  filed
    .replace(/\s*\(.*$/u, '')
    .split(', ')
    .toReversed()
    .join(' ');

function volumeOfSeries(record: CatalogRecord): VolumeOfSeries[] {
  const { series, volume, isSeriesFromTitle } = record.context;
  const author = record.authors.find(({ role }) => role === 'main');
  const { title } = record;
  return series === undefined ||
    volume === undefined ||
    author === undefined ||
    isSeriesFromTitle === true ||
    normalizeText(series) === normalizeText(title)
    ? []
    : [{ record, title, series, number: volume, author: spokenName(author.name) }];
}

type Written = Pick<ComplementVolume, 'title' | 'subtitle'>;
type Shape = readonly [string, (volume: VolumeOfSeries, number: number) => Written];
const SHAPES: readonly Shape[] = [
  [
    'S - Tome n / T',
    ({ title, series }, n) => ({ title: `${series} - Tome ${n}`, subtitle: title }),
  ],
  ['S - Tome n - T', ({ title, series }, n) => ({ title: `${series} - Tome ${n} - ${title}` })],
  ['S, tome n : T', ({ title, series }, n) => ({ title: `${series}, tome ${n} : ${title}` })],
  ['T / S - Tome n', ({ title, series }, n) => ({ title, subtitle: `${series} - Tome ${n}` })],
  ['T - S T.n', ({ title, series }, n) => ({ title: `${title} - ${series} T.${n}` })],
  ['T, tome n', ({ title }, n) => ({ title: `${title}, tome ${n}` })],
  ['T (S, tome n)', ({ title, series }, n) => ({ title: `${title} (${series}, tome ${n})` })],
];

describe('matchComplement, on the recorded volumes of series', () => {
  let volumes: readonly VolumeOfSeries[] = [];
  beforeAll(async () => {
    const pages = await Promise.all(RECORDED.map(async (name) => recorded(name)));
    volumes = pages.flatMap((xml) =>
      unwrap(readSearchResponse(xml, { format: 'full', maxRecords: 20 })).flatMap((record) =>
        volumeOfSeries(record),
      ),
    );
  });

  /** The titles Google may write that do not lead to the record. */
  const refused = (written: (volume: VolumeOfSeries) => Written) =>
    volumes
      .map((volume) => ({ volume, google: written(volume) }))
      .filter(
        ({ volume, google }) =>
          matchComplement(
            volume.record,
            [{ ...google, authors: [volume.author], summary: SUMMARY, link: 'https://x.test/' }],
            MatchingSettings.defaults(),
          ) === undefined,
      )
      .map(({ google }) => google);

  it('has enough of them to say something', () => {
    expect(volumes.length).toBeGreaterThan(15);
  });

  it('knows each by its own title', () => {
    expect(refused(({ title }) => ({ title }))).toStrictEqual([]);
  });

  it.each(SHAPES)('knows each written « %s »', (_shape, written) => {
    expect(refused((volume) => written(volume, volume.number))).toStrictEqual([]);
  });

  it.each(SHAPES)('takes none for the next one, written « %s »', (_shape, written) => {
    expect(refused((volume) => written(volume, volume.number + 1))).toHaveLength(volumes.length);
  });
});
