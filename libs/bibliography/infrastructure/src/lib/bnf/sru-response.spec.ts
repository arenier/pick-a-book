import type { CatalogRecord } from '@pick-a-book/bibliography-domain';
import { unwrap } from '@pick-a-book/shared-result';
import { describe, expect, it } from 'vitest';

import { recorded } from '../testing/bnf-recordings.js';
import { causeOf } from '../testing/causes.js';
import { readAuthorityResponse, readSearchResponse } from './sru-response.js';

/** The pages the recordings were asked for (fixtures/README.md). */
const FULL_PAGE = { format: 'full', maxRecords: 20 } as const;
const LIGHT_PAGE = { format: 'light', maxRecords: 100 } as const;

/** A recording without its records, the count it announces left as it was. */
const withoutRecords = (xml: string) =>
  xml.replace(/<srw:records>[\s\S]*<\/srw:records>/u, '<srw:records/>');

/** What a spec compares of a record: everything but its raw form. */
const summaryOf = (record: CatalogRecord) => ({
  id: record.id.value,
  title: record.title,
  titleComplement: record.titleComplement,
  authors: record.authors.map((author) => ({ ...author, authorityId: author.authorityId?.value })),
  context: record.context,
});

const unimarc = async (name: Parameters<typeof recorded>[0]) =>
  readSearchResponse(await recorded(name), FULL_PAGE);

describe('readSearchResponse, a UNIMARC record read whole (research.md §5.2)', () => {
  it('reads the title, the authors with their role and authority, and the series with its volume', async () => {
    const result = await unimarc('percy-segment');

    expect(
      unwrap(result)
        .slice(0, 1)
        .map((record) => summaryOf(record)),
    ).toStrictEqual([
      {
        id: 'ark:/12148/cb43412440m',
        title: 'La mer des monstres',
        titleComplement: undefined,
        authors: [
          { name: 'Venditti, Robert', role: 'main', authorityId: '16156175' },
          { name: 'Futaki, Attila', role: 'secondary', authorityId: '15839330' },
          { name: 'Riordan, Rick', role: 'secondary', authorityId: '15554874' },
        ],
        context: {
          series: 'Percy Jackson',
          volume: 2,
          collection: 'Percy Jackson',
          publisher: '12 bis',
        },
      },
    ]);
  });

  it('reads the volume and the series from the title when no series zone names them', async () => {
    const result = await unimarc('percy-title-and-author');

    expect(
      unwrap(result)
        .filter((record) => record.id.value === 'ark:/12148/cb48697059t')
        .map((record) => record.context),
    ).toStrictEqual([
      {
        series: 'Percy Jackson et les Olympiens',
        volume: 2,
        publisher: 'le Livre de poche jeunesse',
      },
    ]);
  });
});

describe('readSearchResponse, the authors of a UNIMARC record', () => {
  it('reads a co-author as a main author, and a complement of title', async () => {
    const result = await unimarc('aswany-title-only');

    expect(
      unwrap(result)
        .slice(1, 2)
        .map((record) => summaryOf(record)),
    ).toStrictEqual([
      {
        id: 'ark:/12148/cb442235048',
        title: "L'immeuble Yacoubian",
        titleComplement: 'roman',
        authors: [
          { name: 'Aswānī, ʿAlāʾ al-', role: 'main', authorityId: '14623756' },
          { name: 'Gauthier, Gilles', role: 'secondary', authorityId: '15049935' },
        ],
        context: { collection: 'Babel', publisher: 'Actes Sud' },
      },
    ]);
  });

  it('reads 701 as a main author', async () => {
    const result = await unimarc('lunes-17');

    expect(
      unwrap(result)
        .at(0)
        ?.authors.map((author) => [author.name, author.role]),
    ).toStrictEqual([
      ['Garcia, Kami', 'main'],
      ['Stohl, Margaret', 'main'],
      ['Rigoureau, Luc', 'secondary'],
    ]);
  });
});

describe('readSearchResponse, a whole page', () => {
  it.each([
    ['lunes-18', FULL_PAGE, 'unimarc', /^<mxc:record\b[\s\S]*<\/mxc:record>$/u],
    ['misspelt-author-only', LIGHT_PAGE, 'dublin-core', /^<oai_dc:dc\b[\s\S]*<\/oai_dc:dc>$/u],
  ] as const)(
    'keeps each record of %s as the catalogue wrote it',
    async (name, asked, format, whole) => {
      const records = unwrap(readSearchResponse(await recorded(name), asked));

      // Its own form, not a neighbour's: the raw names the record it is kept with.
      expect(records.filter((record) => !record.raw.includes(record.id.value))).toStrictEqual([]);
      expect(records.filter((record) => !whole.test(record.raw))).toStrictEqual([]);
      expect(new Set(records.map((record) => record.format))).toStrictEqual(new Set([format]));
    },
  );

  it.each([
    ['percy-title-and-author', 12],
    ['eternels', 20],
    ['exercices-de-style', 20],
    ['pavots', 6],
    ['pennac-ferrandez', 12],
    ['permuted-title-only', 20],
  ] as const)('reads every record of %s', async (name, count) => {
    const result = await unimarc(name);

    expect(unwrap(result)).toHaveLength(count);
  });

  it('reads an empty answer as no record', async () => {
    await expect(unimarc('fabricated-title-only')).resolves.toStrictEqual({ ok: true, value: [] });
  });
});

describe('readSearchResponse, a Dublin Core record (the light format)', () => {
  it('reads the title before its statement of responsibility, creators as main authors', async () => {
    const result = readSearchResponse(await recorded('misspelt-author-only'), LIGHT_PAGE);

    expect(
      unwrap(result)
        .filter((record) => record.id.value === 'ark:/12148/cb436951159')
        .map((record) => summaryOf(record)),
    ).toStrictEqual([
      {
        id: 'ark:/12148/cb436951159',
        title: 'Le Petit Prince pour les bébés',
        titleComplement: undefined,
        authors: [{ name: 'Saint-Exupéry, Antoine de', role: 'main', authorityId: undefined }],
        context: { collection: 'Premiers cubes pour les bébés', publisher: 'Fleurus' },
      },
    ]);
  });

  it('reads contributors as secondary authors, and every record of the page', async () => {
    const result = readSearchResponse(await recorded('misspelt-author-only'), LIGHT_PAGE);

    expect(unwrap(result)).toHaveLength(100);
    expect(
      unwrap(result)
        .filter((record) => record.id.value === 'ark:/12148/cb347500663')
        .map((record) => [record.format, record.authors.map((author) => author.role)]),
    ).toStrictEqual([['dublin-core', ['secondary']]]);
  });
});

/** The titles of a page that start with some words, each once. */
const titlesStarting = async (name: Parameters<typeof recorded>[0], start: string) => [
  ...new Set(
    unwrap(readSearchResponse(await recorded(name), LIGHT_PAGE))
      .map((record) => record.title)
      .filter((title) => title.startsWith(start)),
  ),
];

describe('readSearchResponse, the statements a Dublin Core record joins to its fields', () => {
  it('leaves the edition and the author after it out of the title', async () => {
    await expect(
      titlesStarting('misspelt-author-only', 'Lettres à sa mère'),
    ).resolves.toStrictEqual(['Lettres à sa mère...', 'Lettres à sa mère']);
  });

  it('keeps parentheses that name no edition', async () => {
    await expect(titlesStarting('misspelt-author-only', 'Planète')).resolves.toStrictEqual([
      'Planète terre (Bastia)',
    ]);
  });

  it('keeps the initials of an author, and leaves out the role', async () => {
    const page = unwrap(readSearchResponse(await recorded('initials-author-only'), LIGHT_PAGE));
    const names = page.flatMap((record) => record.authors.map((author) => author.name));

    expect([...new Set(names.filter((name) => name.startsWith('Rowling')))]).toStrictEqual([
      'Rowling, J. K.',
    ]);
  });
});

describe('readSearchResponse, a multilingual Dublin Core page', () => {
  it('reads every record, a title marked with its language by its text', async () => {
    const result = readSearchResponse(await recorded('multilingual-author-only'), LIGHT_PAGE);

    expect(unwrap(result)).toHaveLength(100);
    expect(
      unwrap(result)
        .filter((record) => record.id.value === 'ark:/12148/cb46120939d')
        .map((record) => [record.title, record.context.publisher]),
    ).toStrictEqual([['Holokratía...', '[s.n.]']]);
  });
});

describe('readSearchResponse, an answer that does not prove itself (all or nothing)', () => {
  it.each([
    ['not XML at all', 'Service Unavailable'],
    ['XML that is no SRU answer', '<html/>'],
  ])('refuses %s', (_case, xml) => {
    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
  });

  // Read as an empty page, a refused request would prove an absence: a definitive « non trouvé ».
  it('refuses a diagnostic, which comes with zero records', async () => {
    const xml = await recorded('empty-term-diagnostic');

    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
    expect(causeOf(readSearchResponse(xml, LIGHT_PAGE))).toBe('invalid_response');
  });

  it('refuses a page whose records it cannot keep as the catalogue wrote them', async () => {
    const xml = (await recorded('lunes-17')).replaceAll('mxc:', 'marc:');

    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
  });

  it('refuses the whole page when one record has no title', async () => {
    const xml = (await recorded('lunes-17')).replace(
      /<mxc:datafield tag="200"[\s\S]*?<\/mxc:datafield>/u,
      '',
    );

    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
  });
});

// A page short of what it announces would pass for a proof of absence: a definitive « non trouvé ».
describe('readSearchResponse, a page short of the records it announces', () => {
  it('refuses a page that announces records and holds none', async () => {
    const xml = withoutRecords(await recorded('lunes-17'));

    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
  });

  it('refuses a page that lost one of its records', async () => {
    const xml = (await recorded('lunes-17')).replace(/<srw:record>[\s\S]*?<\/srw:record>/u, '');

    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
  });

  it('refuses a count that is not a number', async () => {
    const xml = (await recorded('fabricated-title-only')).replace(
      '<srw:numberOfRecords>0<',
      '<srw:numberOfRecords>none<',
    );

    expect(causeOf(readSearchResponse(xml, FULL_PAGE))).toBe('invalid_response');
  });
});

describe('readAuthorityResponse', () => {
  it('refuses a diagnostic', async () => {
    const result = readAuthorityResponse(await recorded('empty-term-diagnostic'));

    expect(causeOf(result)).toBe('invalid_response');
  });

  it('refuses an answer that announces the record and does not hold it', async () => {
    const xml = withoutRecords(await recorded('aswany-authority'));

    expect(causeOf(readAuthorityResponse(xml))).toBe('invalid_response');
  });

  it('reads the rejected forms of an authority record', async () => {
    const result = readAuthorityResponse(await recorded('aswany-authority'));

    expect(unwrap(result)).toContain('Aswany, Alaa el-');
  });

  it('refuses an answer that is not an SRU response', () => {
    const result = readAuthorityResponse('<html/>');

    expect(causeOf(result)).toBe('invalid_response');
  });
});
