import {
  CatalogName,
  CatalogRecord,
  type BibliographicCatalogPort,
  type CatalogPage,
  type CatalogQuery,
  type CatalogRecordFields,
  type CatalogUnavailable,
} from '@pick-a-book/bibliography-domain';
import { ok, unwrap, type Result } from '@pick-a-book/shared-result';
import { normalizeText } from '@pick-a-book/shared-text-match';

import { DURAS_AUTHORITY } from './stub-authority.adapter.js';

const record = (fields: Omit<CatalogRecordFields, 'raw' | 'format'>) =>
  unwrap(CatalogRecord.of({ ...fields, raw: `<stub id="${fields.id}"/>`, format: 'unimarc' }));

const duras = { name: 'Duras, Marguerite', role: 'main', authorityId: DURAS_AUTHORITY } as const;

/**
 * The records of the stub catalogue, written by hand: the books of the stub scanner, with what
 * makes a reconciliation interesting — two editions of one work, two works under one title.
 * Their ARKs are made up and point at nothing.
 */
const RECORDS: readonly CatalogRecord[] = [
  record({
    id: 'ark:/12148/cbstubamant1',
    title: "L'amant",
    authors: [duras],
    context: { publisher: 'Les Éditions de Minuit' },
  }),
  record({
    id: 'ark:/12148/cbstubamant2',
    title: "L'amant",
    authors: [duras],
    context: { collection: 'Double', publisher: 'Les Éditions de Minuit' },
  }),
  record({
    id: 'ark:/12148/cbstubchoses',
    title: 'Les choses',
    titleComplement: 'une histoire des années soixante',
    authors: [{ name: 'Perec, Georges', role: 'main' }],
    context: { publisher: 'Julliard' },
  }),
  record({
    id: 'ark:/12148/cbstubplace1',
    title: 'La place',
    authors: [{ name: 'Ernaux, Annie', role: 'main' }],
    context: { publisher: 'Gallimard' },
  }),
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
}
