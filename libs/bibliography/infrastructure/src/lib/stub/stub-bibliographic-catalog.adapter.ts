import {
  CatalogName,
  CatalogRecord,
  type BibliographicCatalogPort,
  type CatalogPage,
  type CatalogQuery,
  type CatalogRecordFields,
  type CatalogRecordId,
  type CatalogUnavailable,
} from '@pick-a-book/bibliography-domain';
import { ok, unwrap, type Result } from '@pick-a-book/shared-result';
import { normalizeText } from '@pick-a-book/shared-text-match';

import { DURAS_AUTHORITY } from './stub-authority.adapter.js';

type Zones = readonly (readonly [tag: string, subfields: Readonly<Record<string, string>>])[];

/** A record as the catalogue would write it, so that its details read like a real one's. */
const unimarc = (id: string, zones: Zones) =>
  `<record id="${id}">${zones
    .map(
      ([tag, subfields]) =>
        `<datafield tag="${tag}">${Object.entries(subfields)
          .map(([code, text]) => `<subfield code="${code}">${text}</subfield>`)
          .join('')}</datafield>`,
    )
    .join('')}</record>`;

const record = (fields: Omit<CatalogRecordFields, 'raw' | 'format'>, zones: Zones = []) =>
  unwrap(CatalogRecord.of({ ...fields, raw: unimarc(fields.id, zones), format: 'unimarc' }));

const duras = { name: 'Duras, Marguerite', role: 'main', authorityId: DURAS_AUTHORITY } as const;

const PLACE = {
  id: 'ark:/12148/cbstubplace1',
  title: 'La place',
  authors: [{ name: 'Ernaux, Annie', role: 'main' }],
  context: { publisher: 'Gallimard' },
} as const;

/** Found light, as the author-only step of the BnF gives them: its card has to ask it whole. */
const LIGHT_PLACE = unwrap(
  CatalogRecord.of({ ...PLACE, raw: `<dc id="${PLACE.id}"/>`, format: 'dublin-core' }),
);

const FULL_PLACE = record(PLACE, [
  ['010', { d: '6,50 EUR' }],
  // Not a translation in truth: the one book here that shows what a translation holds.
  ['101', { a: 'fre', c: 'eng' }],
  ['210', { c: 'Gallimard', d: 'DL 1983' }],
  ['215', { a: '1 vol. (113 p.)', d: '21 cm' }],
  ['225', { a: 'Collection de test', v: '12' }],
  ['454', { t: 'An Invented Title' }],
  ['686', { a: '803' }],
  ['801', { c: '20211011' }],
]);

/**
 * The records of the stub catalogue, written by hand: the books of the stub scanner, with what
 * makes a reconciliation interesting — two editions of one work, two works under one title.
 * Their ARKs are made up and point at nothing.
 */
const RECORDS: readonly CatalogRecord[] = [
  record(
    {
      id: 'ark:/12148/cbstubamant1',
      title: "L'amant",
      authors: [duras],
      context: { publisher: 'Les Éditions de Minuit' },
    },
    [
      ['010', { a: '978-2-7073-0695-1', d: '49 F' }],
      ['101', { a: 'fre' }],
      ['210', { c: 'Les Éditions de Minuit', d: 'impr. 1984' }],
      ['215', { a: '142 p.', d: '19 cm' }],
      ['330', { a: 'Un résumé écrit pour le catalogue de test.', 2: 'éditeur' }],
      ['686', { a: '803' }],
      ['801', { c: '20211011' }],
    ],
  ),
  record({
    id: 'ark:/12148/cbstubamant2',
    title: "L'amant",
    authors: [duras],
    context: { collection: 'Double', publisher: 'Les Éditions de Minuit' },
  }),
  record(
    {
      id: 'ark:/12148/cbstubchoses',
      title: 'Les choses',
      titleComplement: 'une histoire des années soixante',
      authors: [{ name: 'Perec, Georges', role: 'main' }],
      context: { publisher: 'Julliard' },
    },
    [
      ['101', { a: 'fre' }],
      ['210', { c: 'Julliard', d: '1965' }],
      ['801', { c: '20211011' }],
    ],
  ),
  LIGHT_PLACE,
  record({
    id: 'ark:/12148/cbstubplace2',
    title: 'La place',
    titleComplement: 'roman',
    authors: [{ name: 'Dupuis, Henri', role: 'main' }],
    context: {},
  }),
];

const wordsOf = (text: string) => new Set(normalizeText(text).split(' ').filter(Boolean));

/** Whether every word asked is in the text, as the BnF's `all` relation reads a query. */
function hasEveryWord(asked: string | undefined, texts: readonly string[]): boolean {
  if (asked === undefined) {
    return true;
  }
  const words = wordsOf(texts.join(' '));
  return [...wordsOf(asked)].every((word) => words.has(word));
}

/**
 * A catalogue in memory, for working on the API and the front without the BnF
 * (`BIBLIOGRAPHIC_CATALOG_PROVIDER=stub`). It filters its records as the catalogue would, and
 * leaves the verdict to the domain like any adapter.
 */
export class StubBibliographicCatalogAdapter implements BibliographicCatalogPort {
  readonly name = unwrap(CatalogName.of('stub'));

  async search(
    query: CatalogQuery,
    _signal: AbortSignal,
  ): Promise<Result<CatalogPage, CatalogUnavailable>> {
    const found = RECORDS.filter(
      (candidate) =>
        hasEveryWord(query.title, [candidate.title]) &&
        hasEveryWord(
          query.author,
          candidate.authors.map((author) => author.name),
        ),
    );
    return ok({ records: found.slice(0, query.maxRecords) });
  }

  async findFull(
    id: CatalogRecordId,
    _signal: AbortSignal,
  ): Promise<Result<CatalogRecord | undefined, CatalogUnavailable>> {
    return ok(
      [FULL_PLACE, ...RECORDS].find(
        (candidate) => candidate.format === 'unimarc' && candidate.id.equals(id),
      ),
    );
  }
}
